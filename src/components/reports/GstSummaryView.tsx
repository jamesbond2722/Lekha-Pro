import React from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { generateGstSummary } from '../../services/accounting';
import { exportToCsv } from '../../services/tallyXml';
import { FileCheck, Download, ArrowLeft, ShieldCheck, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export const GstSummaryView: React.FC = () => {
  const { vouchers, activeCompany, setActiveView } = useApp();

  const gst = generateGstSummary(vouchers);

  const handleExportCsv = () => {
    const headers = [
      'HSN / SAC Code', 'Description', 'Quantity', 'Unit', 
      'Taxable Value (Rs)', 'GST Rate (%)', 
      'CGST (Rs)', 'SGST (Rs)', 'IGST (Rs)', 'Total Value (Rs)'
    ];
    const rows = gst.hsnSummary.map(item => [
      item.hsnCode,
      item.description,
      item.qty,
      item.unitSymbol,
      (item.taxablePaise / 100).toFixed(2),
      item.gstRate,
      (item.cgstPaise / 100).toFixed(2),
      (item.sgstPaise / 100).toFixed(2),
      (item.igstPaise / 100).toFixed(2),
      (item.totalPaise / 100).toFixed(2)
    ]);
    exportToCsv(`GSTR1_HSN_Summary_${activeCompany?.name}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5 bg-[#0A192F] text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#1E3A5F] gap-2">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded bg-[#132A44] hover:bg-[#1C3E60] text-slate-300"
            title="Back to Dashboard (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-[#F7B500]" />
              <span>GST Compliance Summary (GSTR-1 & GSTR-3B)</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Company GSTIN: <span className="text-amber-300 font-bold">{activeCompany?.gstin}</span> • State: {activeCompany?.state} ({activeCompany?.stateCode})
            </p>
          </div>
        </div>

        <button
          onClick={handleExportCsv}
          className="flex items-center space-x-1.5 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-3 py-1.5 rounded text-xs font-medium border border-[#2C4F76]"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span>Export HSN CSV for Portal</span>
        </button>
      </div>

      {/* GSTR-1 vs GSTR-3B Side by Side Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Outward Taxable Supplies (GSTR-1 Liability) */}
        <div className="bg-[#10243C] border border-emerald-800/60 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C3A5C]">
            <span className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-1.5 font-mono">
              <ArrowUpRight className="w-4 h-4" />
              <span>1. Outward Supplies (Sales / Tax Liability)</span>
            </span>
            <span className="text-[10px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded font-mono">
              {gst.outwardInvoiceCount} Invoices
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-300">Total Taxable Turnover:</span>
              <span className="font-mono font-bold text-white">{formatPaise(gst.outwardTaxablePaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">Central Tax (CGST):</span>
              <span className="font-mono text-emerald-300">{formatPaise(gst.outwardCgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">State Tax (SGST):</span>
              <span className="font-mono text-emerald-300">{formatPaise(gst.outwardSgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">Integrated Tax (IGST):</span>
              <span className="font-mono text-purple-300">{formatPaise(gst.outwardIgstPaise)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold font-mono text-white bg-[#0F2236] p-2 rounded">
              <span>Total Output Tax Payable:</span>
              <span className="text-emerald-400">{formatPaise(gst.outwardTotalTaxPaise)}</span>
            </div>
          </div>
        </div>

        {/* Inward Taxable Supplies (GSTR-3B Input Tax Credit / ITC) */}
        <div className="bg-[#10243C] border border-orange-800/60 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between pb-2 border-b border-[#1C3A5C]">
            <span className="text-xs font-bold uppercase text-orange-400 flex items-center gap-1.5 font-mono">
              <ArrowDownLeft className="w-4 h-4" />
              <span>2. Inward Supplies (Purchases / Input Tax Credit)</span>
            </span>
            <span className="text-[10px] bg-orange-950 text-orange-300 px-2 py-0.5 rounded font-mono">
              {gst.inwardInvoiceCount} Bills
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-300">Total Purchase Value:</span>
              <span className="font-mono font-bold text-white">{formatPaise(gst.inwardTaxablePaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">Eligible ITC - CGST:</span>
              <span className="font-mono text-orange-300">{formatPaise(gst.inwardCgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">Eligible ITC - SGST:</span>
              <span className="font-mono text-orange-300">{formatPaise(gst.inwardSgstPaise)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-[#16304C]">
              <span className="text-slate-400">Eligible ITC - IGST:</span>
              <span className="font-mono text-purple-300">{formatPaise(gst.inwardIgstPaise)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-bold font-mono text-white bg-[#0F2236] p-2 rounded">
              <span>Total Input Tax Credit (ITC):</span>
              <span className="text-orange-400">{formatPaise(gst.inwardTotalTaxPaise)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Net GST Payment / ITC Carry-Forward Banner */}
      <div className="bg-[#122A44] border-2 border-[#F7B500] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-bold uppercase text-[#F7B500] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#F7B500]" />
            <span>Net GST Liability after ITC Adjustment</span>
          </span>
          <p className="text-xs text-slate-300 mt-1">
            CGST Balance: <span className="font-mono text-white font-bold">{formatPaise(gst.netCgstLiabilityPaise)}</span> • SGST Balance: <span className="font-mono text-white font-bold">{formatPaise(gst.netSgstLiabilityPaise)}</span> • IGST Balance: <span className="font-mono text-white font-bold">{formatPaise(gst.netIgstLiabilityPaise)}</span>
          </p>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-mono text-slate-400 uppercase">Net Payable / (Credit)</div>
          <div className="text-2xl font-bold font-mono text-amber-300">
            {formatPaise(gst.netTotalLiabilityPaise)}
          </div>
        </div>
      </div>

      {/* HSN-Wise Summary Table */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#183556] px-4 py-2.5 border-b border-[#23456C] flex items-center justify-between">
          <span className="text-xs font-bold uppercase font-mono text-white">
            Table 12: HSN-Wise Summary of Outward Supplies (GSTR-1)
          </span>
          <span className="text-xs font-mono text-amber-300">{gst.hsnSummary.length} HSN Codes</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F2236] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                <th className="py-2.5 px-3">HSN Code</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-2 text-right">Total Qty</th>
                <th className="py-2.5 px-2 text-center">Unit</th>
                <th className="py-2.5 px-3 text-right">Taxable Value (₹)</th>
                <th className="py-2.5 px-2 text-center">Rate</th>
                <th className="py-2.5 px-2 text-right">CGST (₹)</th>
                <th className="py-2.5 px-2 text-right">SGST (₹)</th>
                <th className="py-2.5 px-2 text-right">IGST (₹)</th>
                <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Total (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#17304D]">
              {gst.hsnSummary.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    No sales recorded yet. Record sales to populate HSN summary.
                  </td>
                </tr>
              ) : (
                gst.hsnSummary.map((item, idx) => (
                  <tr key={idx} className="hover:bg-[#142C48] transition">
                    <td className="py-2 px-3 font-mono font-bold text-amber-300">
                      {item.hsnCode}
                    </td>
                    <td className="py-2 px-3 font-semibold text-white">
                      {item.description}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-200">
                      {item.qty}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-400">
                      {item.unitSymbol}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-200">
                      {formatPaise(item.taxablePaise, false)}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-amber-400">
                      {item.gstRate}%
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-300">
                      {formatPaise(item.cgstPaise, false)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-emerald-300">
                      {formatPaise(item.sgstPaise, false)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-purple-300">
                      {formatPaise(item.igstPaise, false)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-white bg-[#0F2236]">
                      {formatPaise(item.totalPaise, false)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
