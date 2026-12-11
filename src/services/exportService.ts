import { insertEditLogEntry } from './editLogService';
import { triggerReportPrint } from '../utils/printHelper';
import { consumeStudioCapture } from '../utils/customExportEngine';
import { buildXlsxWorkbookBytes } from '../utils/xlsxWriter';
import { getDbBridge } from './dbBridge';

export interface ExportColumn {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'money' | 'qty' | 'date' | 'rate' | 'badge';
  total?: boolean;
}

export interface ExportOptions {
  reportId: string;
  title: string;
  columns: ExportColumn[];
  rows: Record<string, any>[];
  totals?: Record<string, number>;
  companyName?: string;
  periodLabel?: string;
}

export function logExportEvent(reportId: string, format: string): void {
  try {
    insertEditLogEntry({
      entity_type: 'REPORT',
      entity_id: reportId,
      action: 'EXPORT',
      reason: `Exported as ${format.toUpperCase()}`
    }).catch(err => console.warn('Export log skipped:', err));
  } catch (err) {
    // Non-blocking for export
  }
}

import { saveTextFileWithPicker } from '../utils/fileSaveHelper';

function triggerDownload(fileName: string, content: string, mimeType: string): void {
  const ext = fileName.split('.').pop()?.toLowerCase() || 'txt';
  void saveTextFileWithPicker({
    suggestedFileName: fileName,
    content,
    mimeType,
    title: 'Choose Save Location',
    filters: [{ name: `${ext.toUpperCase()} Files (*.${ext})`, extensions: [ext] }]
  });
}

// 1. CSV Export (UTF-8 with BOM)
export function exportToCsv(opts: ExportOptions): void {
  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  const exportHeaders = opts.columns.map((c) => c.label);
  const exportRows: (string | number)[][] = opts.rows.map((row) =>
    opts.columns.map((col) => {
      const val = row[col.key];
      if (val === undefined || val === null) return '';
      if (col.type === 'money') {
        return typeof val === 'number' ? (val / 100).toFixed(2) : String(val);
      }
      return String(val);
    })
  );
  if (opts.totals && Object.keys(opts.totals).length > 0) {
    exportRows.push(
      opts.columns.map((col) => {
        if (col.total && opts.totals![col.key] !== undefined) {
          return (opts.totals![col.key] / 100).toFixed(2);
        }
        return col.key === opts.columns[0]?.key ? 'TOTAL' : '';
      })
    );
  }
  if (consumeStudioCapture(`${safeName}_${new Date().toISOString().slice(0, 10)}.csv`, exportHeaders, exportRows)) {
    return;
  }
  logExportEvent(opts.reportId, 'csv');
  const bom = '\uFEFF';
  const headers = exportHeaders.map((h) => `"${h.replace(/"/g, '""')}"`).join(',');
  const dataLines = exportRows.map((row) =>
    row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')
  );
  const csvContent = bom + [headers, ...dataLines].join('\r\n');
  triggerDownload(`${safeName}_${new Date().toISOString().slice(0, 10)}.csv`, csvContent, 'text/csv;charset=utf-8;');
}

// 2. Real Styled Excel (.xlsx) Export
export function exportToXlsxXml(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'xlsx');
  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${safeName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  const headers = opts.columns.map((c) => c.label);
  const rows: (string | number)[][] = opts.rows.map((row) =>
    opts.columns.map((col) => {
      const val = row[col.key];
      if (val === undefined || val === null) return '';
      if (col.type === 'money') return typeof val === 'number' ? (val / 100).toFixed(2) : String(val);
      return String(val);
    })
  );
  if (opts.totals && Object.keys(opts.totals).length > 0) {
    rows.push(
      opts.columns.map((col) => {
        if (col.total && opts.totals![col.key] !== undefined) return (opts.totals![col.key] / 100).toFixed(2);
        return col.key === opts.columns[0]?.key ? 'TOTAL' : '';
      })
    );
  }
  const metaLines: string[][] = [];
  if (opts.companyName) metaLines.push([opts.companyName]);
  metaLines.push([`${opts.title}${opts.periodLabel ? ` — ${opts.periodLabel}` : ''}`]);
  metaLines.push([]);

  const bytes = buildXlsxWorkbookBytes({ headers, rows, metaLines }, opts.title);
  const db = getDbBridge();
  if (db?.saveXlsxFile) {
    void db.saveXlsxFile(fileName, Array.from(bytes));
    return;
  }
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// 3. JSON Export
export function exportToJson(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'json');
  const exportPayload = {
    reportId: opts.reportId,
    title: opts.title,
    exportedAt: new Date().toISOString(),
    companyName: opts.companyName,
    period: opts.periodLabel,
    columns: opts.columns,
    totals: opts.totals,
    data: opts.rows
  };
  const json = JSON.stringify(exportPayload, null, 2);
  const safeName = (opts.title || 'Report').replace(/[^a-zA-Z0-9_-]/g, '_');
  triggerDownload(`${safeName}_${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
}

// 4. Print Trigger
export function printReport(opts: ExportOptions): void {
  logExportEvent(opts.reportId, 'print');
  triggerReportPrint();
}
