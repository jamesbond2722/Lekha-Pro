import { triggerReportPrint } from './printHelper';
import { buildCompressedXlsxWorkbookBytesAsync, type XlsxRowKind } from './xlsxWriter';
import type { ExportCellType } from '../shared/exportColumnTypes';
import { getDbBridge } from '../services/dbBridge';
import type { CustomExportPayload, CustomExportPrefs } from './customExportPrefs';

type StudioListener = (payload: CustomExportPayload) => void;

const studioListeners = new Set<StudioListener>();
let pendingCaptureMeta: Omit<CustomExportPayload, 'filename' | 'headers' | 'rows'> | null = null;

export function subscribeCustomExportStudio(listener: StudioListener): () => void {
  studioListeners.add(listener);
  return () => {
    studioListeners.delete(listener);
  };
}

export function openCustomExportStudio(payload: CustomExportPayload): boolean {
  if (studioListeners.size === 0) return false;
  studioListeners.forEach((fn) => fn(payload));
  return true;
}

/**
 * Arms a one-shot interception around an existing report's CSV builder so
 * Alt+E / "Choose Columns & Export" opens the Custom Export Studio with that
 * report's exact real headers & filtered rows, without duplicating builders.
 */
export function triggerCustomExportCapture(
  meta: Omit<CustomExportPayload, 'filename' | 'headers' | 'rows'>,
  invokeLegacyCsvBuilder: () => void
): void {
  pendingCaptureMeta = meta;
  try {
    invokeLegacyCsvBuilder();
  } finally {
    pendingCaptureMeta = null;
  }
}

export function consumeStudioCapture(
  filename: string,
  headers: string[],
  rows: (string | number)[][],
  extras?: { columnTypes?: ExportCellType[]; rowKinds?: XlsxRowKind[] }
): boolean {
  if (!pendingCaptureMeta || studioListeners.size === 0) return false;
  const meta = pendingCaptureMeta;
  pendingCaptureMeta = null;
  openCustomExportStudio({
    ...meta,
    filename,
    headers,
    rows,
    columnTypes: extras?.columnTypes,
    rowKinds: extras?.rowKinds,
  });
  return true;
}

function isSummaryTotalRow(row: (string | number)[]): boolean {
  const joined = row.slice(0, 4).map((v) => String(v ?? '').trim()).join(' ');
  return /^(total|grand\s+total)\b/i.test(joined) || /\bTOTAL\s*\(/i.test(joined);
}

export interface FilteredExportMatrix {
  headers: string[];
  rows: (string | number)[][];
  metaLines: string[][];
  columnTypes?: ExportCellType[];
  rowKinds?: XlsxRowKind[];
}

export function buildFilteredExportMatrix(
  payload: CustomExportPayload,
  prefs: CustomExportPrefs
): FilteredExportMatrix {
  const chosenSet = new Set(prefs.selectedColumns);
  const colIndices = payload.headers
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => chosenSet.size === 0 || chosenSet.has(h))
    .map(({ i }) => i);

  const activeIndices = colIndices.length > 0 ? colIndices : payload.headers.map((_, i) => i);
  const headers = activeIndices.map((idx) => payload.headers[idx]);

  const keptRowIndices = payload.rows
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => prefs.includeTotalRows || !isSummaryTotalRow(r));
  const rows = keptRowIndices.map(({ r }) => activeIndices.map((idx) => r[idx] ?? ''));
  const columnTypes = payload.columnTypes ? activeIndices.map((idx) => payload.columnTypes![idx]) : undefined;
  const rowKinds = payload.rowKinds ? keptRowIndices.map(({ i }) => payload.rowKinds![i]) : undefined;

  const metaLines: string[][] = [];
  if (prefs.includeCompanyHeader) {
    if (payload.companyName) {
      metaLines.push([`${payload.companyName}${payload.gstin ? ` (GSTIN: ${payload.gstin})` : ''}`]);
    }
    metaLines.push([`${payload.title}${payload.periodLabel ? ` — ${payload.periodLabel}` : ''}`]);
    if (payload.filterSummary) {
      metaLines.push([`Applied View & Filters: ${payload.filterSummary}`]);
    }
    metaLines.push([]);
  }

  return { headers, rows, metaLines, columnTypes, rowKinds };
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerFileDownload(fileName: string, content: BlobPart, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Wide multi-column registers use Landscape A4 PDF; invoices and final accounts use Portrait A4. */
export function isWideRegisterReport(reportKey: string, title = ''): boolean {
  const probe = `${reportKey || ''} ${title || ''}`.toLowerCase();
  if (/invoice|receipt|payment|contra|journal|balance.?sheet|profit.?loss|p&l|trial.?balance|ledger.?statement/.test(probe)) {
    return false;
  }
  return /day.?book|gstr|stock.?summary|outstanding|register|ageing|hsn.?summary/.test(probe);
}

export async function executeCustomExport(
  payload: CustomExportPayload,
  prefs: CustomExportPrefs
): Promise<{ ok: boolean; message: string; filePath?: string }> {
  const baseName = (payload.filename || payload.title || 'Report')
    .replace(/\.(xlsx|csv|json|pdf)$/i, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  if (prefs.format === 'print') {
    if (payload.onPrint) payload.onPrint();
    else triggerReportPrint();
    return { ok: true, message: 'Sent to printer' };
  }

  if (prefs.format === 'pdf') {
    const api = (window as any).electronAPI;
    if (api?.savePdf) {
      // Hide export modal & wait 2 frames so the dialog never prints into the PDF
      if (typeof document !== 'undefined') document.body.classList.add('lekhapro-pdf-capturing');
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      const landscape = isWideRegisterReport(payload.reportKey, payload.title);
      try {
        const res = await api.savePdf({ suggestedFileName: `${baseName}.pdf`, pageSize: 'A4', landscape });
      if (res?.success) {
        return { ok: true, message: 'PDF saved successfully', filePath: res.filePath };
      }
        if (res?.canceled) return { ok: false, message: 'PDF save cancelled' };
        return { ok: false, message: res?.error || 'Could not save PDF' };
      } finally {
        if (typeof document !== 'undefined') document.body.classList.remove('lekhapro-pdf-capturing');
      }
    }
    if (payload.onPrint) payload.onPrint();
    else triggerReportPrint();
    return { ok: true, message: 'Opened PDF print dialog' };
  }

  const matrix = buildFilteredExportMatrix(payload, prefs);

  if (prefs.format === 'xlsx') {
    const bytes = await buildCompressedXlsxWorkbookBytesAsync(matrix, payload.title, matrix.columnTypes, matrix.rowKinds);
    const db = getDbBridge();
    if (db?.saveXlsxFile) {
      const saveRes = await db.saveXlsxFile(`${baseName}.xlsx`, Array.from(bytes));
      if (saveRes?.success) {
        return { ok: true, message: `Exported ${matrix.rows.length} rows to Excel (.xlsx)`, filePath: saveRes.filePath };
      }
      if (saveRes?.canceled) return { ok: false, message: 'Excel export cancelled' };
    }
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    triggerFileDownload(
      `${baseName}.xlsx`,
      buffer,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    return { ok: true, message: `Exported ${matrix.rows.length} rows to Excel (.xlsx)` };
  }

  if (prefs.format === 'json') {
    const objects = matrix.rows.map((row) => {
      const record: Record<string, string | number> = {};
      matrix.headers.forEach((col, i) => {
        record[col] = row[i] ?? '';
      });
      return record;
    });
    const doc = {
      title: payload.title,
      companyName: payload.companyName,
      gstin: payload.gstin,
      period: payload.periodLabel,
      exportedAt: new Date().toISOString(),
      columns: matrix.headers,
      rows: objects
    };
    triggerFileDownload(`${baseName}.json`, JSON.stringify(doc, null, 2), 'application/json');
    return { ok: true, message: `Exported ${matrix.rows.length} rows to JSON` };
  }

  const lines = [
    ...matrix.metaLines.map((line) => line.map(escapeCsvCell).join(',')),
    matrix.headers.map(escapeCsvCell).join(','),
    ...matrix.rows.map((row) => row.map(escapeCsvCell).join(','))
  ].join('\r\n');

  triggerFileDownload(`${baseName}.csv`, `\uFEFF${lines}`, 'text/csv;charset=utf-8;');
  return { ok: true, message: `Exported ${matrix.rows.length} rows to Excel CSV` };
}
