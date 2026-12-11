import React from 'react';
import { Download, FileSpreadsheet, Mail, Printer, Receipt, Share2, SlidersHorizontal, X } from 'lucide-react';
import type { PluginSettings, Voucher } from '../../types';
import type { VoucherPrintMeta } from './printDocumentConfig';
import type { InvoicePageSize } from './invoiceOutputConfig';

const COPY_OPTIONS = [
  'Original for Recipient',
  'Duplicate for Transporter',
  'Triplicate for Supplier',
  'Extra Copy'
];

interface TaxInvoiceControlsBarProps {
  vch: Voucher;
  meta: VoucherPrintMeta;
  copyLabel: string;
  onCopyLabelChange: (label: string) => void;
  pageSize?: InvoicePageSize;
  onPageSizeChange?: (size: InvoicePageSize) => void;
  showCustomize: boolean;
  onToggleCustomize: () => void;
  pluginSettings: PluginSettings;
  savingPdf: boolean;
  pdfToast: { message: string; filePath?: string } | null;
  onPrint: () => void;
  onSavePdf: () => void;
  onExportCsv: () => void;
  onSwitchThermal?: () => void;
  onWhatsAppShare: () => void;
  onEmailShare?: () => void;
  onClose: () => void;
}

export const TaxInvoiceControlsBar: React.FC<TaxInvoiceControlsBarProps> = ({
  vch,
  meta,
  copyLabel,
  onCopyLabelChange,
  pageSize = 'a4_standard',
  onPageSizeChange,
  showCustomize,
  onToggleCustomize,
  pluginSettings,
  savingPdf,
  pdfToast,
  onPrint,
  onSavePdf,
  onExportCsv,
  onSwitchThermal,
  onWhatsAppShare,
  onEmailShare,
  onClose
}) => (
  <div className="bg-surface-subtle text-fg px-4 py-2.5 border-b border-line flex flex-wrap items-center justify-between gap-2 shrink-0 print:hidden">
    <div className="text-xs font-semibold flex items-center gap-2">
      <span className="bg-accent-soft text-accent border border-line px-2.5 py-0.5 rounded-full">{meta.badge}</span>
      <span className="tabular-nums font-bold">{vch.voucherNumber}</span>
      {pdfToast && (
        <span data-testid="print-pdf-status" className="text-[11px] font-medium text-accent ml-1 inline-flex items-center gap-1.5">
          <span>{pdfToast.message}</span>
          {pdfToast.filePath && (
            <>
              <button
                type="button"
                data-testid="print-open-pdf-btn"
                onClick={() => { void (window as any).electronAPI?.openFile?.(pdfToast.filePath); }}
                className="px-1.5 py-0.5 rounded bg-accent text-accent-fg text-[10px] font-semibold"
              >
                Open File
              </button>
              <button
                type="button"
                data-testid="print-show-folder-btn"
                onClick={() => { void (window as any).electronAPI?.showInFolder?.(pdfToast.filePath); }}
                className="px-1.5 py-0.5 rounded border border-line bg-surface text-fg text-[10px] font-semibold"
              >
                Show in Folder
              </button>
            </>
          )}
        </span>
      )}
    </div>

    <div className="flex flex-wrap items-center gap-1.5">
      {meta.kind === 'taxInvoice' && (
        <select
          aria-label="Invoice Copy Type"
          value={copyLabel}
          onChange={(e) => onCopyLabelChange(e.target.value)}
          className="bg-surface text-fg text-xs px-2.5 py-1.5 rounded-lg border border-line"
        >
          {COPY_OPTIONS.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}

      {meta.kind === 'taxInvoice' && onPageSizeChange && (
        <select
          aria-label="Invoice Page Size"
          value={pageSize}
          onChange={(e) => onPageSizeChange(e.target.value as InvoicePageSize)}
          className="bg-surface text-fg text-xs px-2.5 py-1.5 rounded-lg border border-line"
        >
          <option value="a4_standard">A4 Standard</option>
          <option value="a4_compact">A4 Compact (1-Page Fit)</option>
          <option value="a5">A5 Half-Page</option>
          {meta.supportsThermal && pluginSettings.thermalReceipt && (
            <option value="thermal_80mm">80mm Thermal</option>
          )}
        </select>
      )}

      <button
        type="button"
        data-testid="print-customize-btn"
        onClick={onToggleCustomize}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
          showCustomize
            ? 'bg-accent text-accent-fg border-accent'
            : 'bg-surface hover:bg-app border-line text-fg hover:border-accent'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span>Customize Output (F12)</span>
      </button>

      {meta.supportsThermal && pluginSettings.thermalReceipt && onSwitchThermal && (
        <button
          type="button"
          onClick={onSwitchThermal}
          className="flex items-center gap-1.5 bg-surface hover:bg-app border border-line hover:border-accent text-fg px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>{pluginSettings.thermalPaperWidth} Receipt</span>
        </button>
      )}

      <button
        type="button"
        data-testid="print-export-csv-btn"
        onClick={onExportCsv}
        className="flex items-center gap-1.5 bg-surface hover:bg-app border border-line hover:border-accent text-fg px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
      >
        <FileSpreadsheet className="w-3.5 h-3.5" />
        <span>Export CSV</span>
      </button>

      {pluginSettings.whatsappShare && meta.kind !== 'accounting' && (
        <>
          <button
            type="button"
            data-testid="print-whatsapp-btn"
            onClick={onWhatsAppShare}
            className="flex items-center gap-1.5 bg-surface hover:bg-app border border-line hover:border-success text-success px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </button>
          {onEmailShare && (
            <button
              type="button"
              data-testid="print-email-btn"
              onClick={onEmailShare}
              className="flex items-center gap-1.5 bg-surface hover:bg-app border border-line hover:border-accent text-accent px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email</span>
            </button>
          )}
        </>
      )}

      <button
        type="button"
        data-testid="print-save-pdf-btn"
        disabled={savingPdf}
        onClick={onSavePdf}
        className="flex items-center gap-1.5 bg-surface hover:bg-app border border-line hover:border-accent text-accent px-3 py-1.5 rounded-lg text-xs font-semibold transition disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{savingPdf ? 'Saving PDF...' : 'Save PDF'}</span>
      </button>

      <button
        type="button"
        onClick={onPrint}
        className="flex items-center gap-1.5 bg-accent hover:opacity-95 text-accent-fg px-3.5 py-1.5 rounded-lg text-xs font-semibold transition shadow-sm"
      >
        <Printer className="w-3.5 h-3.5" />
        <span>{meta.a4ButtonTitle}</span>
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close print preview"
        className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-app transition"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  </div>
);
