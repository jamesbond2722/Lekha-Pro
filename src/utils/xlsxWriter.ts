/**
 * src/utils/xlsxWriter.ts
 * ---------------------------------------------------------------------------
 * Compact, Filter-Proof Multi-Sheet Office Open XML (.xlsx) Workbook Writer:
 *   - Uses `xl/sharedStrings.xml` deduplication + ZIP DEFLATE compression so
 *     17,000-row Day Book exports shrink from 4-5 MB down to ~200-400 KB.
 *   - Emits live Excel `=SUBTOTAL(9, ...)` formulas on Grand Total money cells
 *     so applying any Excel AutoFilter automatically recalculates visible sums.
 *   - Styles repeated `Date`, `Vch Type`, and `Vch No` cells on child rows
 *     with subtle muted wrapped text (Style 20) so AutoFilter keeps every line
 *     item of a voucher intact without visual clutter.
 * ---------------------------------------------------------------------------
 */
import type { FilteredExportMatrix } from './customExportEngine';
import type { ExportCellType } from '../shared/exportColumnTypes';
import {
  XLSX_STYLES_XML,
  buildXlsxZipArchive,
  buildCompressedXlsxZipArchiveAsync,
} from './xlsxStylesAndZip';

export type XlsxRowKind = 'normal' | 'voucher_header' | 'dr_cr_child' | 'narration' | 'section' | 'total';

export interface XlsxSheetInput {
  sheetName: string;
  matrix: FilteredExportMatrix;
  columnTypes?: ExportCellType[];
  rowKinds?: XlsxRowKind[];
  tabColorHex?: string;
}

class SharedStringTable {
  private readonly map = new Map<string, number>();
  private readonly list: string[] = [];

  intern(text: string): number {
    const existing = this.map.get(text);
    if (existing !== undefined) return existing;
    const idx = this.list.length;
    this.map.set(text, idx);
    this.list.push(text);
    return idx;
  }

  toXml(): string {
    const items = this.list.map((s) => `<si><t xml:space="preserve">${escapeXml(s)}</t></si>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${this.list.length}" uniqueCount="${this.list.length}">${items}</sst>`;
  }
}

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function colLetter(index: number): string {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function formatIsoDateDisplay(val: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
  if (!m) return val;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mo = months[Number(m[2]) - 1];
  return mo ? `${m[3]}-${mo}-${m[1]}` : val;
}

export function inferColumnTypeFromHeader(header: string): ExportCellType {
  const h = (header || '').trim();
  if (/vch\s*no|voucher\s*(no|number)|invoice\s*no|bill\s*ref|hsn|sac|gstin|code|id$/i.test(h)) return 'id';
  if (/^date$|bill\s*date|due\s*date|filed\s*on/i.test(h)) return 'date';
  if (/running\s*balance|closing\s*balance|opening\s*balance/i.test(h)) return 'balanceDrCr';
  if (/qty|quantity/i.test(h)) return 'qty';
  if (/amount|rs|₹|debit|credit|tax|cgst|sgst|igst|gst|value|rate|total|pending|cleared|wdv|dep/i.test(h)) return 'money';
  return 'text';
}

function parseNumericAndSide(val: string | number): { num: number; side?: 'Dr' | 'Cr' } | null {
  if (typeof val === 'number' && Number.isFinite(val)) return { num: val };
  const s = String(val ?? '').trim();
  if (!s || s === '—' || s === '-') return null;
  const sideMatch = /\s+(Dr|Cr)$/i.exec(s);
  const side = sideMatch ? (sideMatch[1].toUpperCase() === 'DR' ? 'Dr' : 'Cr') : undefined;
  const cleaned = s.replace(/\s+(Dr|Cr)$/i, '').replace(/₹|,/g, '').trim();
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return { num: side === 'Cr' && num > 0 ? -num : num, side };
}

function classifyRowFallback(row: (string | number)[]): XlsxRowKind {
  const joined = row.slice(0, 4).map((v) => String(v ?? '').trim()).join(' ');
  if (/^(total|grand\s+total|closing\s+balance)/i.test(joined) || /TOTAL\s*\(/i.test(joined)) return 'total';
  if (/^\s*(Narration:|GST Breakup)/i.test(String(row[1] ?? row[3] ?? ''))) return 'narration';
  if (/^\s*(Dr|Cr)\s*\|/i.test(String(row[1] ?? row[3] ?? ''))) return 'dr_cr_child';
  return 'normal';
}

function estimateRowHeight(row: (string | number)[], widths: number[], kind: XlsxRowKind): number {
  let maxLines = 1;
  for (let i = 0; i < row.length; i++) {
    const str = String(row[i] ?? '');
    if (!str) continue;
    const explicitLines = str.split('\n').length;
    const colW = Math.max(10, widths[i] || 16);
    const wrapped = Math.ceil(str.length / colW);
    maxLines = Math.max(maxLines, explicitLines, wrapped);
  }
  const base = kind === 'total' ? 22 : kind === 'voucher_header' ? 20 : 18;
  return Math.min(96, Math.max(base, maxLines * 15));
}

function buildWorksheetXml(sheet: XlsxSheetInput, sst: SharedStringTable): string {
  const { matrix, columnTypes, rowKinds, tabColorHex } = sheet;
  const colCount = Math.max(1, matrix.headers.length);
  const lastCol = colLetter(colCount - 1);
  const colTypes: ExportCellType[] = matrix.headers.map(
    (h, i) => columnTypes?.[i] ?? inferColumnTypeFromHeader(h),
  );
  const widths = matrix.headers.map((h, i) => {
    if (colTypes[i] === 'date') return 14;
    if (colTypes[i] === 'id') return Math.max(13, Math.min(20, h.length + 5));
    if (colTypes[i] === 'money' || colTypes[i] === 'balanceDrCr') return Math.max(16, h.length + 4);
    return Math.max(14, Math.min(44, h.length + 6));
  });

  const rowsXml: string[] = [];
  const merges: string[] = [];
  let rowNum = 0;

  for (let mi = 0; mi < matrix.metaLines.length; mi++) {
    rowNum += 1;
    const text = matrix.metaLines[mi]?.[0] ? String(matrix.metaLines[mi][0]) : '';
    if (text) {
      const styleId = mi === 0 ? 1 : 6;
      rowsXml.push(`<row r="${rowNum}" ht="${mi === 0 ? 24 : 18}" customHeight="1"><c r="A${rowNum}" t="s" s="${styleId}"><v>${sst.intern(text)}</v></c></row>`);
      if (colCount > 1) merges.push(`<mergeCell ref="A${rowNum}:${lastCol}${rowNum}"/>`);
    } else {
      rowsXml.push(`<row r="${rowNum}" ht="8" customHeight="1"/>`);
    }
  }

  rowNum += 1;
  const headerRowNum = rowNum;
  const firstDataRowNum = headerRowNum + 1;
  const headerCells = matrix.headers
    .map((h, ci) => `<c r="${colLetter(ci)}${rowNum}" t="s" s="2"><v>${sst.intern(String(h))}</v></c>`)
    .join('');
  rowsXml.push(`<row r="${rowNum}" ht="26" customHeight="1">${headerCells}</row>`);

  let normalRowIdx = 0;
  let lastDataRowNum = headerRowNum;

  for (let ri = 0; ri < matrix.rows.length; ri++) {
    const row = matrix.rows[ri];
    rowNum += 1;
    const kind = rowKinds?.[ri] ?? classifyRowFallback(row);
    const isTotalRow = kind === 'total';
    if (!isTotalRow) lastDataRowNum = rowNum;
    const isZebra = kind === 'normal' && normalRowIdx++ % 2 === 1;
    const cells: string[] = [];

    for (let ci = 0; ci < colCount; ci++) {
      const raw = row[ci] ?? '';
      const cType = colTypes[ci];
      const str = cType === 'date' ? formatIsoDateDisplay(String(raw)) : String(raw);
      if (str.length > 0 && cType !== 'date') {
        widths[ci] = Math.max(widths[ci], Math.min(44, str.length + 4));
      }
      const colCode = colLetter(ci);
      const ref = `${colCode}${rowNum}`;
      const isChildMetaCol = (kind === 'dr_cr_child' || kind === 'narration') && (cType === 'date' || cType === 'id' || ci === 2);

      if (cType === 'id' || cType === 'text' || cType === 'date') {
        const sId =
          isTotalRow ? 4
          : kind === 'voucher_header' || kind === 'section' ? 7
          : isChildMetaCol ? 20
          : kind === 'dr_cr_child' ? 13
          : kind === 'narration' ? 15
          : cType === 'date' ? 12
          : isZebra ? 16 : 0;
        if (!str) cells.push(`<c r="${ref}" s="${sId}"/>`);
        else cells.push(`<c r="${ref}" t="s" s="${sId}"><v>${sst.intern(str)}</v></c>`);
        continue;
      }

      const parsed = parseNumericAndSide(raw);
      if (!parsed) {
        const sId = isTotalRow ? 4 : kind === 'voucher_header' ? 7 : kind === 'narration' ? 15 : 0;
        if (!str) cells.push(`<c r="${ref}" s="${sId}"/>`);
        else cells.push(`<c r="${ref}" t="s" s="${sId}"><v>${sst.intern(str)}</v></c>`);
        continue;
      }

      if (cType === 'money' && parsed.num === 0 && !isTotalRow) {
        const blankStyle = kind === 'voucher_header' ? 7 : kind === 'dr_cr_child' ? 13 : isZebra ? 16 : 0;
        cells.push(`<c r="${ref}" s="${blankStyle}"/>`);
        continue;
      }

      // Live SUBTOTAL(9, ...) formula on Grand Total money columns so Excel filtering auto-recalculates
      if (isTotalRow && cType === 'money' && lastDataRowNum >= firstDataRowNum) {
        cells.push(`<c r="${ref}" s="5"><f>SUBTOTAL(9,${colCode}${firstDataRowNum}:${colCode}${lastDataRowNum})</f><v>${parsed.num}</v></c>`);
        continue;
      }

      const styleId =
        cType === 'balanceDrCr' ? (isTotalRow ? 11 : 10)
        : cType === 'qty' ? 9
        : isTotalRow ? 5
        : kind === 'voucher_header' || kind === 'section' ? 8
        : kind === 'dr_cr_child' ? 14
        : isZebra ? 17 : 3;
      cells.push(`<c r="${ref}" s="${styleId}"><v>${parsed.num}</v></c>`);
    }

    const ht = estimateRowHeight(row, widths, kind);
    rowsXml.push(`<row r="${rowNum}" ht="${ht}" customHeight="1">${cells.join('')}</row>`);
  }

  const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const mergesXml = merges.length > 0 ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : '';
  const filterEndRow = Math.max(headerRowNum, lastDataRowNum);
  const autoFilterXml = `<autoFilter ref="A${headerRowNum}:${lastCol}${filterEndRow}"/>`;
  const sheetPrXml = tabColorHex ? `<sheetPr><tabColor rgb="FF${tabColorHex}"/></sheetPr>` : '';
  const landscape = colCount >= 6 ? ' orientation="landscape"' : '';

  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    sheetPrXml +
    `<sheetViews><sheetView tabSelected="1" workbookViewId="0">` +
    `<pane ySplit="${headerRowNum}" topLeftCell="A${headerRowNum + 1}" activePane="bottomLeft" state="frozen"/>` +
    `</sheetView></sheetViews>` +
    `<cols>${colsXml}</cols>` +
    `<sheetData>${rowsXml.join('')}</sheetData>` +
    autoFilterXml +
    mergesXml +
    `<pageSetup paperSize="9"${landscape} fitToWidth="1" fitToHeight="0"/>` +
    `</worksheet>`
  );
}

function sanitizeSheetName(raw: string, used: Set<string>, fallbackIdx: number): string {
  const base = (raw || `Sheet${fallbackIdx}`).replace(/[\/?*[\]:]/g, ' ').trim().slice(0, 28) || `Sheet${fallbackIdx}`;
  let name = base;
  let n = 2;
  while (used.has(name.toLowerCase())) name = `${base.slice(0, 25)}_${n++}`;
  used.add(name.toLowerCase());
  return name;
}

function prepareWorkbookEntries(sheets: XlsxSheetInput[]): Array<{ name: string; data: Uint8Array }> {
  const enc = new TextEncoder();
  const safeSheets = sheets.length > 0 ? sheets : [{ sheetName: 'Report', matrix: { headers: ['Info'], rows: [], metaLines: [] } }];
  const usedNames = new Set<string>();
  const resolved = safeSheets.map((s, idx) => ({ ...s, sheetName: sanitizeSheetName(s.sheetName, usedNames, idx + 1) }));
  const sst = new SharedStringTable();
  const sheetXmls = resolved.map((s) => buildWorksheetXml(s, sst));

  const overrides = resolved
    .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join('');
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const sheetTags = resolved.map((s, i) => `<sheet name="${escapeXml(s.sheetName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetTags}</sheets></workbook>`;
  const sheetRels = resolved.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('');
  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetRels}<Relationship Id="rId${resolved.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${resolved.length + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;

  const entries: Array<{ name: string; data: Uint8Array }> = [
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rootRels) },
    { name: 'xl/workbook.xml', data: enc.encode(workbookXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(wbRels) },
    { name: 'xl/styles.xml', data: enc.encode(XLSX_STYLES_XML) },
    { name: 'xl/sharedStrings.xml', data: enc.encode(sst.toXml()) },
  ];
  sheetXmls.forEach((xml, i) => {
    entries.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: enc.encode(xml) });
  });
  return entries;
}

export function buildMultiSheetXlsxWorkbookBytes(sheets: XlsxSheetInput[]): Uint8Array {
  return buildXlsxZipArchive(prepareWorkbookEntries(sheets));
}

export async function buildCompressedXlsxWorkbookBytesAsync(
  matrix: FilteredExportMatrix,
  sheetTitle = 'Report',
  explicitTypes?: ExportCellType[],
  rowKinds?: XlsxRowKind[],
): Promise<Uint8Array> {
  return buildCompressedXlsxZipArchiveAsync(
    prepareWorkbookEntries([{ sheetName: sheetTitle, matrix, columnTypes: explicitTypes, rowKinds, tabColorHex: '1E3A5F' }]),
  );
}

export function buildXlsxWorkbookBytes(
  matrix: FilteredExportMatrix,
  sheetTitle = 'Report',
  explicitTypes?: ExportCellType[],
  rowKinds?: XlsxRowKind[],
): Uint8Array {
  return buildMultiSheetXlsxWorkbookBytes([
    { sheetName: sheetTitle, matrix, columnTypes: explicitTypes, rowKinds, tabColorHex: '1E3A5F' },
  ]);
}
