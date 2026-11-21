import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { Download } from 'lucide-react';

export interface Gstr1Data {
  b2bInvoices: {
    gstin: string;
    tradeName: string;
    invoiceNo: string;
    date: string;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    totalPaise: number;
  }[];
  b2csTotalTaxablePaise: number;
  b2csTotalTaxPaise: number;
  hsnSummary: {
    hsn: string;
    description: string;
    uqc: string;
    qtyMilli: number;
    taxablePaise: number;
    taxPaise: number;
  }[];
}

interface Gstr1TableSectionProps {
  data: Gstr1Data;
  onExportJson: () => void;
}

export const Gstr1TableSection: React.FC<Gstr1TableSectionProps> = ({ data, onExportJson }) => {
  const totalB2bTaxable = data.b2bInvoices.reduce((acc, inv) => acc + inv.taxablePaise, 0);
  const totalB2bTax = data.b2bInvoices.reduce((acc, inv) => acc + inv.cgstPaise + inv.sgstPaise + inv.igstPaise, 0);

  return (
    <div className="space-y-4">
      {/* Header with Export */}
      <div className="flex justify-between items-center bg-[#13304F] p-3 rounded border border-[#234E70]">
        <div>
          <h3 className="text-sm font-bold text-amber-300 font-mono uppercase">
            GSTR-1: Statement of Outward Supplies
          </h3>
          <p className="text-xs text-slate-300">
            Official monthly / quarterly return format for GST Portal filing
          </p>
        </div>
        <button
          type="button"
          onClick={onExportJson}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow"
        >
          <Download className="w-4 h-4" />
          <span>Export GSTR-1 JSON</span>
        </button>
      </div>

      {/* Table 4: B2B Invoices */}
      <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
        <div className="bg-[#173B60] px-4 py-2 border-b border-[#234E70] flex justify-between items-center">
          <span className="text-xs font-bold text-slate-100 font-mono">
            Table 4: B2B Invoices (Taxable Outward Supplies to Registered Persons)
          </span>
          <span className="text-xs font-num font-semibold text-amber-300">
            Total: {formatPaise(totalB2bTaxable + totalB2bTax)}
          </span>
        </div>
        <div className="overflow-x-auto max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70] sticky top-0">
              <tr>
                <th className="p-2 border-r border-[#234E70]">Recipient GSTIN</th>
                <th className="p-2 border-r border-[#234E70]">Party Name</th>
                <th className="p-2 border-r border-[#234E70]">Invoice No</th>
                <th className="p-2 border-r border-[#234E70]">Date</th>
                <th className="p-2 border-r border-[#234E70] text-right">Taxable (₹)</th>
                <th className="p-2 border-r border-[#234E70] text-right">CGST</th>
                <th className="p-2 border-r border-[#234E70] text-right">SGST</th>
                <th className="p-2 border-r border-[#234E70] text-right">IGST</th>
                <th className="p-2 text-right">Total Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D4064] text-slate-200">
              {data.b2bInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-4 text-center text-slate-400">
                    No B2B sales registered in this period.
                  </td>
                </tr>
              ) : (
                data.b2bInvoices.map((inv, idx) => (
                  <tr key={idx} className="hover:bg-[#16385B] transition">
                    <td className="p-2 border-r border-[#1D4064] font-mono text-amber-300 font-semibold">{inv.gstin}</td>
                    <td className="p-2 border-r border-[#1D4064] font-semibold">{inv.tradeName}</td>
                    <td className="p-2 border-r border-[#1D4064] font-mono">{inv.invoiceNo}</td>
                    <td className="p-2 border-r border-[#1D4064] font-mono">{inv.date}</td>
                    <td className="p-2 border-r border-[#1D4064] text-right font-num">{formatPaise(inv.taxablePaise)}</td>
                    <td className="p-2 border-r border-[#1D4064] text-right font-num text-emerald-400">{formatPaise(inv.cgstPaise)}</td>
                    <td className="p-2 border-r border-[#1D4064] text-right font-num text-emerald-400">{formatPaise(inv.sgstPaise)}</td>
                    <td className="p-2 border-r border-[#1D4064] text-right font-num text-emerald-400">{formatPaise(inv.igstPaise)}</td>
                    <td className="p-2 text-right font-num font-bold text-white">{formatPaise(inv.totalPaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 7 & Table 12 Summary Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Table 7: B2C Small */}
        <div className="bg-[#102A45] border border-[#234E70] rounded p-3 space-y-2">
          <div className="text-xs font-bold text-slate-100 font-mono border-b border-[#234E70] pb-1">
            Table 7: B2C (Small) Invoices (Unregistered)
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Taxable Value:</span>
            <span className="font-num font-bold text-white">{formatPaise(data.b2csTotalTaxablePaise)}</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Total Tax:</span>
            <span className="font-num font-bold text-emerald-400">{formatPaise(data.b2csTotalTaxPaise)}</span>
          </div>
        </div>

        {/* Table 12: HSN Summary */}
        <div className="bg-[#102A45] border border-[#234E70] rounded p-3 space-y-2">
          <div className="text-xs font-bold text-slate-100 font-mono border-b border-[#234E70] pb-1">
            Table 12: HSN Summary of Outward Supplies ({data.hsnSummary.length} codes)
          </div>
          <div className="overflow-y-auto max-h-28 text-xs">
            {data.hsnSummary.map((h, i) => (
              <div key={i} className="flex justify-between py-0.5 border-b border-[#1D4064] text-slate-300">
                <span className="font-mono text-amber-300">{h.hsn}</span>
                <span className="truncate max-w-[120px]">{h.description}</span>
                <span className="font-num">{formatPaise(h.taxablePaise)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
