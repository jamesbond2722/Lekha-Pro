import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { buildXlsxWorkbookBytes } from '../../utils/xlsxWriter';
import { saveBinaryFileWithPicker, saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { triggerReportPrint } from '../../utils/printHelper';
import { copyText } from '../../utils/copyText';
import { buildReadableExportFileName } from '../../utils/exportFileName';
import { sanitizeCsvCell } from '../../shared/csvSanitizer';
import type { ExportColumn } from '../../services/exportService';

export interface ExportMenuProps {
  reportName: string;
  companyName?: string;
  periodLabel?: string;
  fromDate?: string;
  toDate?: string;
  filterSummary?: string;
  columns: ExportColumn[];
  rows: Record<string, any>[];
  totals?: Record<string, number>;
  /** Optional custom overrides when a screen already builds specialized PDF/Excel output. */
  onExportExcel?: () => void | Promise<void>;
  onExportCsv?: () => void | Promise<void>;
  onExportPdf?: () => void | Promise<void>;
  onPrint?: () => void;
  buttonLabel?: string;
  className?: string;
}

function formatCellValue(col: ExportColumn, raw: unknown): string | number {
  if (raw === null || raw === undefined) return '';
  if (col.type === 'money' && typeof raw === 'number') {
    return Number((raw / 100).toFixed(2));
  }
  if (col.type === 'qty' && typeof raw === 'number') {
    return Number((raw / 1000).toFixed(3));
  }
  return typeof raw === 'number' ? raw : String(raw);
}

function buildMatrix(props: ExportMenuProps): {
  headerBanner: string[][];
  tableHeaders: string[];
  tableRows: (string | number)[][];
} {
  const headerBanner: string[][] = [];
  if (props.companyName) headerBanner.push(['Company', props.companyName]);
  headerBanner.push(['Report', props.reportName]);
  if (props.periodLabel || (props.fromDate && props.toDate)) {
    headerBanner.push(['Period', props.periodLabel || `${props.fromDate} to ${props.toDate}`]);
  }
  if (props.filterSummary) headerBanner.push(['Filters', props.filterSummary]);

  const tableHeaders = props.columns.map((c) => c.label);
  const tableRows: (string | number)[][] = props.rows.map((row) =>
    props.columns.map((col) => formatCellValue(col, row[col.key]))
  );

  if (props.totals && Object.keys(props.totals).length > 0) {
    tableRows.push(
      props.columns.map((col, idx) => {
        if (col.total && props.totals && props.totals[col.key] !== undefined) {
          return formatCellValue(col, props.totals[col.key]);
        }
        return idx === 0 ? 'TOTAL' : '';
      })
    );
  }
  return { headerBanner, tableHeaders, tableRows };
}

export const ExportMenu: React.FC<ExportMenuProps> = (props) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleExcel = async () => {
    setOpen(false);
    if (props.onExportExcel) {
      await props.onExportExcel();
      return;
    }
    const { headerBanner, tableHeaders, tableRows } = buildMatrix(props);
    const bytes = buildXlsxWorkbookBytes(
      {
        metaLines: [],
        headers: tableHeaders,
        rows: [...headerBanner, [], ...tableRows].map((r) => r.map((c) => String(c ?? '')))
      },
      props.reportName.slice(0, 31) || 'Report',
    );
    const fileName = buildReadableExportFileName({
      reportName: props.reportName,
      periodLabel: props.periodLabel,
      fromDate: props.fromDate,
      toDate: props.toDate,
      extension: 'xlsx'
    });
    await saveBinaryFileWithPicker({
      suggestedFileName: fileName,
      bytes,
      category: 'reports',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
    });
  };

  const handleCsv = async () => {
    setOpen(false);
    if (props.onExportCsv) {
      await props.onExportCsv();
      return;
    }
    const { headerBanner, tableHeaders, tableRows } = buildMatrix(props);
    const lines = [
      ...headerBanner.map((r) => r.map((c) => sanitizeCsvCell(c)).join(',')),
      headerBanner.length > 0 ? '' : null,
      tableHeaders.map((h) => sanitizeCsvCell(h)).join(','),
      ...tableRows.map((r) => r.map((c) => sanitizeCsvCell(String(c))).join(','))
    ].filter((x): x is string => x !== null);
    const fileName = buildReadableExportFileName({
      reportName: props.reportName,
      periodLabel: props.periodLabel,
      fromDate: props.fromDate,
      toDate: props.toDate,
      extension: 'csv'
    });
    await saveTextFileWithPicker({
      suggestedFileName: fileName,
      content: `\uFEFF${lines.join('\r\n')}`,
      category: 'reports',
      mimeType: 'text/csv;charset=utf-8;',
      filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }]
    });
  };

  const handlePdf = async () => {
    setOpen(false);
    if (props.onExportPdf) {
      await props.onExportPdf();
      return;
    }
    triggerReportPrint();
  };

  const handlePrint = () => {
    setOpen(false);
    if (props.onPrint) props.onPrint();
    else triggerReportPrint();
  };

  const handleCopy = async () => {
    const { tableHeaders, tableRows } = buildMatrix(props);
    const tsv = [
      tableHeaders.join('\t'),
      ...tableRows.map((r) => r.map((c) => String(c)).join('\t'))
    ].join('\n');
    const res = await copyText(tsv);
    if (res.ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    setOpen(false);
  };

  return (
    <div ref={menuRef} className={`relative inline-block lp-no-print ${props.className || ''}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="lp-btn-secondary inline-flex items-center gap-1.5 text-xs"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Download className="w-3.5 h-3.5" />}
        <span>{copied ? 'Copied ✓' : props.buttonLabel || 'Export'}</span>
        <ChevronDown className="w-3.5 h-3.5 text-fg-muted" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1 w-48 rounded-lg border border-line bg-surface-raised shadow-floating z-50 py-1 text-sm"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleExcel()}
            className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4 text-success" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCsv()}
            className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2"
          >
            <FileText className="w-4 h-4 text-accent" />
            <span>CSV (.csv)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => void handlePdf()}
            className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2"
          >
            <FileText className="w-4 h-4 text-danger" />
            <span>Save as PDF</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handlePrint}
            className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2"
          >
            <Printer className="w-4 h-4 text-fg-secondary" />
            <span>Print</span>
          </button>
          <div className="my-1 border-t border-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopy()}
            className="w-full px-3 py-1.5 text-left text-fg hover:bg-row-hover flex items-center gap-2"
          >
            <Copy className="w-4 h-4 text-fg-secondary" />
            <span>Copy Table</span>
          </button>
        </div>
      )}
    </div>
  );
};
