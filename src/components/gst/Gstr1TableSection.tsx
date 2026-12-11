import React, { useRef, useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { CheckCircle2, ChevronDown, Download, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react';
import { Gstr1ExtraTables, type Gstr1Data } from './Gstr1ExtraTables';
import { convertEditedGstr1ExcelToJson, exportGstr1PortalExcel } from '../../utils/gstPortalExcelConverter';
import { exportGstr1StructuredExcel } from '../../shared/gstStructuredExcelBuilder';
import { GstExportFormatModal } from './GstExportFormatModal';
import { useApp } from '../../context/AppContext';

export type { Gstr1Data };

interface Gstr1TableSectionProps {
  data: Gstr1Data;
  onExportJson: () => void;
}

export const Gstr1TableSection: React.FC<Gstr1TableSectionProps> = ({ data, onExportJson }) => {
  const { activeCompany, currentDate } = useApp();
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelMsg, setExcelMsg] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const totalB2bTaxable = data.b2bInvoices.reduce((acc, inv) => acc + inv.taxablePaise, 0);
  const totalB2bTax = data.b2bInvoices.reduce((acc, inv) => acc + inv.cgstPaise + inv.sgstPaise + inv.igstPaise, 0);
  const gstin = activeCompany?.gstin || '';
  const fp = (currentDate || '').slice(5, 7) + (currentDate || '').slice(0, 4);

  return (
    <div className="space-y-4">
      {/* Header with Export */}
      <div className="flex flex-wrap justify-between items-center gap-2 bg-surface p-3 rounded border border-line">
        <div>
          <h3 className="text-sm font-bold text-accent font-mono uppercase">
            GSTR-1: Sales &amp; Outward Supplies (Verify in Excel or Export JSON)
          </h3>
          <p className="text-xs text-fg-muted">
            Tables 4 (B2B), 5 (B2CL), 6A (Exports), 7 (B2CS), 8 (Nil), 9B (CDNR), 12 (HSN) &amp; 13 (Docs)
          </p>
          {validationMsg && (
            <p className="text-xs text-success font-medium mt-1 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {validationMsg}
            </p>
          )}
          {excelMsg && <p className="text-xs text-success font-medium mt-1">{excelMsg}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void convertEditedGstr1ExcelToJson(f, gstin, fp)
                .then((r) => { if (r?.success) setExcelMsg(`Converted Excel to Portal JSON: ${r.filePath || 'Saved'}`); })
                .catch((err) => setExcelMsg(`Convert failed: ${err?.message || err}`));
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              const missingGstin = data.b2bInvoices.filter((i) => !i.gstin || i.gstin.length !== 15).length;
              setValidationMsg(
                missingGstin > 0
                  ? `${missingGstin} B2B invoice(s) have an invalid 15-character GSTIN.`
                  : `Validated ${data.b2bInvoices.length} B2B invoice(s) — ready for GST Portal JSON.`
              );
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-app text-fg font-semibold rounded border border-line text-xs transition"
          >
            <ShieldCheck className="w-4 h-4 text-success" />
            <span>1. Validate</span>
          </button>
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-accent hover:opacity-90 text-accent-fg font-bold rounded text-xs transition shadow"
          >
            <Download className="w-4 h-4" />
            <span>2. Export (JSON / Excel)</span>
          </button>
          <button
            type="button"
            onClick={() => void exportGstr1PortalExcel(data, gstin, fp).then((r) => { if (r?.success) setExcelMsg(`Saved Portal Excel: ${r.filePath || 'Saved'}`); })}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-surface-subtle hover:bg-app text-fg-secondary hover:text-fg font-medium rounded border border-line text-xs transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-accent" />
            <span>Review in Excel</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex items-center space-x-1 px-2.5 py-1.5 bg-surface-subtle hover:bg-app text-fg-muted hover:text-fg rounded border border-line text-xs transition"
            >
              <span>Advanced</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showAdvanced && (
              <div className="absolute right-0 mt-1 w-56 rounded-lg border border-line bg-surface-raised shadow-floating z-30 p-1">
                <button
                  type="button"
                  onClick={() => { setShowAdvanced(false); excelInputRef.current?.click(); }}
                  className="w-full px-3 py-1.5 text-left text-xs text-fg hover:bg-row-hover rounded flex items-center gap-2"
                >
                  <Upload className="w-3.5 h-3.5 text-accent" />
                  <span>Import corrected Excel &rarr; JSON</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table 4: B2B Invoices */}
      <div className="bg-surface border border-line rounded overflow-hidden shadow">
        <div className="bg-surface px-4 py-2 border-b border-line flex justify-between items-center">
          <span className="text-xs font-bold text-fg font-mono">
            Table 4: B2B Invoices (Registered &amp; SEZ Supplies)
          </span>
          <span className="text-xs font-num font-semibold text-accent">
            Total: {formatPaise(totalB2bTaxable + totalB2bTax)}
          </span>
        </div>
        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-app text-fg-muted font-mono border-b border-line sticky top-0 z-10">
              <tr>
                <th className="p-2 border-r border-line">Recipient GSTIN</th>
                <th className="p-2 border-r border-line">Party Name</th>
                <th className="p-2 border-r border-line">Invoice No</th>
                <th className="p-2 border-r border-line">Date</th>
                <th className="p-2 border-r border-line text-right">Taxable (₹)</th>
                <th className="p-2 border-r border-line text-right">CGST</th>
                <th className="p-2 border-r border-line text-right">SGST</th>
                <th className="p-2 border-r border-line text-right">IGST</th>
                <th className="p-2 text-right">Total Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-fg">
              {data.b2bInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-4 text-center text-fg-muted">
                    No B2B sales registered in this period.
                  </td>
                </tr>
              ) : (
                data.b2bInvoices.map((inv, idx) => (
                  <tr key={idx} className="hover:bg-surface transition">
                    <td className="p-2 border-r border-line font-mono text-accent font-semibold">{inv.gstin}</td>
                    <td className="p-2 border-r border-line font-semibold">{inv.tradeName}</td>
                    <td className="p-2 border-r border-line font-mono">{inv.invoiceNo}</td>
                    <td className="p-2 border-r border-line font-mono">{inv.date}</td>
                    <td className="p-2 border-r border-line text-right font-num">{formatPaise(inv.taxablePaise)}</td>
                    <td className="p-2 border-r border-line text-right font-num text-success">{formatPaise(inv.cgstPaise)}</td>
                    <td className="p-2 border-r border-line text-right font-num text-success">{formatPaise(inv.sgstPaise)}</td>
                    <td className="p-2 border-r border-line text-right font-num text-success">{formatPaise(inv.igstPaise)}</td>
                    <td className="p-2 text-right font-num font-bold text-fg">{formatPaise(inv.totalPaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 7 & Table 12 Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface border border-line rounded p-3 space-y-2">
          <div className="text-xs font-bold text-fg font-mono border-b border-line pb-1">
            Table 7: B2C (Small) Invoices (Unregistered)
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-fg-muted">Taxable Value:</span>
            <span className="font-num font-bold text-fg">{formatPaise(data.b2csTotalTaxablePaise)}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-fg-muted">Total Tax:</span>
            <span className="font-num font-bold text-success">{formatPaise(data.b2csTotalTaxPaise)}</span>
          </div>
        </div>

        <div className="bg-surface border border-line rounded p-3 space-y-2">
          <div className="text-xs font-bold text-fg font-mono border-b border-line pb-1">
            Table 12: HSN Summary of Outward Supplies ({data.hsnSummary.length} codes)
          </div>
          <div className="overflow-y-auto max-h-28 text-xs">
            {data.hsnSummary.length === 0 ? (
              <div className="text-fg-muted py-1">No HSN rows in this period.</div>
            ) : (
              data.hsnSummary.map((h, i) => (
                <div key={i} className="flex justify-between py-0.5 border-b border-line text-fg-muted">
                  <span className="font-mono text-accent">{h.hsn}</span>
                  <span className="truncate max-w-[120px]">{h.description}</span>
                  <span className="font-num">{formatPaise(h.taxablePaise)}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Gstr1ExtraTables data={data} />
          <GstExportFormatModal
        isOpen={exportModalOpen}
        returnTitle="GSTR-1"
        onClose={() => setExportModalOpen(false)}
        onChooseJson={onExportJson}
        onChooseExcel={() => void exportGstr1StructuredExcel(data, { companyName: activeCompany?.name, gstin, periodLabel: fp })}
      />
    </div>
  );
};
