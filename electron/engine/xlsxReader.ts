import * as zlib from 'zlib';

export interface ParsedXlsxSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export interface ParsedXlsxWorkbook {
  success: boolean;
  sheets: ParsedXlsxSheet[];
  error?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

/**
 * Reads ZIP entries using the Central Directory so workbooks saved by Excel,
 * LibreOffice, Zoho, or Google Sheets (including data-descriptor flags) extract reliably.
 */
export function readZipEntries(buf: Buffer): Map<string, Buffer> {
  if (buf.length >= 8 && buf.readUInt32LE(0) === 0xe011cfd0) {
    throw new Error(
      'This is an older Excel 97-2003 (.xls) binary file. Please save it in Excel as .xlsx or .csv (or copy-paste rows directly with Ctrl+C → Ctrl+V).'
    );
  }

  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Could not read Excel (.xlsx) file: invalid ZIP structure.');
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const entries = new Map<string, Buffer>();

  let pos = cdOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) continue;
    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      continue;
    }
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const slice = buf.subarray(dataStart, dataStart + compressedSize);

    const data =
      method === 8 ? zlib.inflateRawSync(slice) : method === 0 ? Buffer.from(slice) : null;
    if (data) entries.set(name.replace(/^\//, ''), data);
  }
  return entries;
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const out: string[] = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRe.exec(xml)) !== null) {
    const inner = m[1];
    const parts: string[] = [];
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRe.exec(inner)) !== null) {
      parts.push(decodeXmlEntities(tm[1]));
    }
    out.push(parts.join(''));
  }
  return out;
}

function parseDateStyleIndices(stylesXml: string | undefined): Set<number> {
  const dateStyles = new Set<number>();
  if (!stylesXml) return dateStyles;
  const customDateFmtIds = new Set<number>();
  const numFmtRe = /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g;
  let nm: RegExpExecArray | null;
  while ((nm = numFmtRe.exec(stylesXml)) !== null) {
    const code = nm[2].toLowerCase().replace(/"[^"]*"/g, '');
    if (/[ymd]/.test(code) && !/[₹$#0]\.0/.test(code)) {
      customDateFmtIds.add(Number(nm[1]));
    }
  }
  const xfsMatch = stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/);
  if (!xfsMatch) return dateStyles;
  const xfRe = /<xf\b([^>]*)/g;
  let idx = 0;
  let xm: RegExpExecArray | null;
  while ((xm = xfRe.exec(xfsMatch[1])) !== null) {
    const fmtMatch = xm[1].match(/numFmtId="(\d+)"/);
    const fmtId = fmtMatch ? Number(fmtMatch[1]) : 0;
    if ((fmtId >= 14 && fmtId <= 22) || (fmtId >= 45 && fmtId <= 47) || customDateFmtIds.has(fmtId)) {
      dateStyles.add(idx);
    }
    idx++;
  }
  return dateStyles;
}

function excelSerialToIso(serial: number): string {
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  return new Date(utcMs).toISOString().slice(0, 10);
}

function colRefToIndex(ref: string): number {
  const letters = (ref.match(/^[A-Za-z]+/) || [''])[0].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function getAttr(attrs: string, name: string): string {
  const m = attrs.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? decodeXmlEntities(m[1]) : '';
}

function parseWorksheetRows(
  sheetXml: string,
  sharedStrings: string[],
  dateStyles: Set<number>
): string[][] {
  const rows: string[][] = [];
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;
  while ((rm = rowRe.exec(sheetXml)) !== null) {
    const rowCells: string[] = [];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rm[1])) !== null) {
      const attrs = cm[1];
      const inner = cm[2] || '';
      const ref = getAttr(attrs, 'r');
      const colIdx = ref ? colRefToIndex(ref) : rowCells.length;
      while (rowCells.length <= colIdx) rowCells.push('');

      const cellType = getAttr(attrs, 't');
      const styleIdx = Number(getAttr(attrs, 's') || -1);
      let value = '';
      if (cellType === 'inlineStr') {
        const tm = inner.match(/<t\b[^>]*>([\s\S]*?)<\/t>/);
        value = tm ? decodeXmlEntities(tm[1]) : '';
      } else {
        const vm = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const raw = vm ? decodeXmlEntities(vm[1]) : '';
        if (cellType === 's') {
          value = sharedStrings[Number(raw)] ?? '';
        } else if (cellType === 'b') {
          value = raw === '1' ? 'TRUE' : 'FALSE';
        } else if ((!cellType || cellType === 'n') && raw && dateStyles.has(styleIdx)) {
          const serial = Number(raw);
          value = Number.isFinite(serial) && serial > 20000 && serial < 75000 ? excelSerialToIso(serial) : raw;
        } else {
          value = raw;
        }
      }
      rowCells[colIdx] = value.trim();
    }
    if (rowCells.some((c) => c !== '')) rows.push(rowCells);
  }
  return rows;
}

export function parseXlsxWorkbookBuffer(buf: Buffer): ParsedXlsxWorkbook {
  try {
    const entries = readZipEntries(buf);
    if (entries.has('EncryptionInfo') || entries.has('EncryptedPackage')) {
      return {
        success: false,
        sheets: [],
        error: 'This Excel file is password-protected. Please remove the password in Excel and try again.'
      };
    }

    const sharedStrings = parseSharedStrings(entries.get('xl/sharedStrings.xml')?.toString('utf8'));
    const dateStyles = parseDateStyleIndices(entries.get('xl/styles.xml')?.toString('utf8'));
    const workbookXml = entries.get('xl/workbook.xml')?.toString('utf8') || '';
    const relsXml = entries.get('xl/_rels/workbook.xml.rels')?.toString('utf8') || '';

    const relTargets = new Map<string, string>();
    const relRe = /<Relationship\b([^>]*)/g;
    let relM: RegExpExecArray | null;
    while ((relM = relRe.exec(relsXml)) !== null) {
      const id = getAttr(relM[1], 'Id');
      const target = getAttr(relM[1], 'Target').replace(/^\//, '');
      if (id && target) {
        relTargets.set(id, target.startsWith('xl/') ? target : `xl/${target}`);
      }
    }

    const sheetRefs: Array<{ name: string; path: string }> = [];
    const sheetRe = /<sheet\b([^>]*)/g;
    let sm: RegExpExecArray | null;
    while ((sm = sheetRe.exec(workbookXml)) !== null) {
      const name = getAttr(sm[1], 'name') || `Sheet ${sheetRefs.length + 1}`;
      const rId = getAttr(sm[1], 'r:id') || getAttr(sm[1], 'id');
      const targetPath = relTargets.get(rId) || `xl/worksheets/sheet${sheetRefs.length + 1}.xml`;
      sheetRefs.push({ name, path: targetPath });
    }

    if (sheetRefs.length === 0) {
      for (const pathKey of Array.from(entries.keys()).sort()) {
        if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(pathKey)) {
          sheetRefs.push({ name: `Sheet ${sheetRefs.length + 1}`, path: pathKey });
        }
      }
    }

    const sheets: ParsedXlsxSheet[] = [];
    for (const ref of sheetRefs) {
      const xmlBuf = entries.get(ref.path);
      if (!xmlBuf) continue;
      const matrix = parseWorksheetRows(xmlBuf.toString('utf8'), sharedStrings, dateStyles);
      if (matrix.length === 0) continue;
      const width = Math.max(...matrix.map((r) => r.length));
      const pad = (r: string[]) => Array.from({ length: width }, (_, idx) => r[idx] || '');
      const headers = pad(matrix[0]).map((h, i) => h || `Column ${i + 1}`);
      const rows = matrix.slice(1).map(pad);
      sheets.push({ name: ref.name, headers, rows });
    }

    if (sheets.length === 0) {
      return { success: false, sheets: [], error: 'No populated sheets found inside that Excel file.' };
    }
    return { success: true, sheets };
  } catch (err: any) {
    return { success: false, sheets: [], error: err?.message || 'Could not read Excel (.xlsx) workbook.' };
  }
}
