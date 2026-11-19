import React from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { generateStockSummary } from '../../services/accounting';
import { exportToCsv } from '../../services/tallyXml';
import { Package, Download, ArrowLeft, Plus } from 'lucide-react';

export const StockSummaryView: React.FC = () => {
  const { stockItems, vouchers, activeCompany, setActiveView, openMasterModal } = useApp();

  const summary = generateStockSummary(stockItems, vouchers);

  const totalOpeningValuePaise = summary.reduce((sum, item) => sum + item.openingValuePaise, 0);
  const totalInwardValuePaise = summary.reduce((sum, item) => sum + item.inwardValuePaise, 0);
  const totalOutwardValuePaise = summary.reduce((sum, item) => sum + item.outwardValuePaise, 0);
  const totalClosingValuePaise = summary.reduce((sum, item) => sum + item.closingValuePaise, 0);

  const handleExportCsv = () => {
    const headers = [
      'Item Name', 'HSN Code', 'Unit', 
      'Opening Qty', 'Opening Value (Rs)', 
      'Inward Qty', 'Inward Value (Rs)', 
      'Outward Qty', 'Outward Value (Rs)', 
      'Closing Qty', 'Avg Rate (Rs)', 'Closing Value (Rs)'
    ];
    const rows = summary.map(item => [
      item.name,
      item.hsnCode,
      item.unitSymbol,
      item.openingQty,
      (item.openingValuePaise / 100).toFixed(2),
      item.inwardQty,
      (item.inwardValuePaise / 100).toFixed(2),
      item.outwardQty,
      (item.outwardValuePaise / 100).toFixed(2),
      item.closingQty,
      (item.avgRatePaise / 100).toFixed(2),
      (item.closingValuePaise / 100).toFixed(2)
    ]);
    exportToCsv(`StockSummary_${activeCompany?.name}.csv`, headers, rows);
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
              <Package className="w-5 h-5 text-[#F7B500]" />
              <span>Stock Summary & Inventory Valuation</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • Quantities, movements, and closing valuations
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => openMasterModal('stockItem')}
            className="flex items-center space-x-1 bg-[#107C41] hover:bg-[#13924d] text-white px-3 py-1.5 rounded text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Alt+C New Item</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="flex items-center space-x-1.5 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-3 py-1.5 rounded text-xs font-medium border border-[#2C4F76]"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Top Valuation Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <span className="text-slate-400 font-mono text-[10px] uppercase">Opening Stock Value</span>
          <div className="text-lg font-bold font-mono text-white mt-1">
            {formatPaise(totalOpeningValuePaise)}
          </div>
        </div>
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <span className="text-slate-400 font-mono text-[10px] uppercase">Total Inward (Purchases)</span>
          <div className="text-lg font-bold font-mono text-orange-400 mt-1">
            {formatPaise(totalInwardValuePaise)}
          </div>
        </div>
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <span className="text-slate-400 font-mono text-[10px] uppercase">Total Outward (Sales)</span>
          <div className="text-lg font-bold font-mono text-emerald-400 mt-1">
            {formatPaise(totalOutwardValuePaise)}
          </div>
        </div>
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <span className="text-slate-400 font-mono text-[10px] uppercase">Closing Stock Valuation</span>
          <div className="text-lg font-bold font-mono text-amber-400 mt-1">
            {formatPaise(totalClosingValuePaise)}
          </div>
        </div>
      </div>

      {/* Stock Summary Table */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#183556] border-b border-[#23456C] text-[10px] font-mono text-slate-300 uppercase">
                <th className="py-2.5 px-3">Item Description</th>
                <th className="py-2.5 px-2">HSN</th>
                <th className="py-2.5 px-2 text-right">Opening Qty</th>
                <th className="py-2.5 px-2 text-right">Inward Qty</th>
                <th className="py-2.5 px-2 text-right">Outward Qty</th>
                <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Closing Balance</th>
                <th className="py-2.5 px-2 text-right">Avg Rate (₹)</th>
                <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Valuation (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#17304D]">
              {summary.map((item) => (
                <tr key={item.id} className="hover:bg-[#142C48] transition">
                  <td className="py-2 px-3 font-semibold text-white">
                    {item.name}
                  </td>
                  <td className="py-2 px-2 font-mono text-slate-400 text-[11px]">
                    {item.hsnCode}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                    {item.openingQty} {item.unitSymbol}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-orange-300">
                    {item.inwardQty > 0 ? `+${item.inwardQty} ${item.unitSymbol}` : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-emerald-300">
                    {item.outwardQty > 0 ? `-${item.outwardQty} ${item.unitSymbol}` : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-white bg-[#0F2236]">
                    {item.closingQty} {item.unitSymbol}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                    {formatPaise(item.avgRatePaise, false)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-amber-300 bg-[#0F2236]">
                    {formatPaise(item.closingValuePaise)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#16385F] border-t-2 border-[#F7B500] font-mono font-bold text-xs text-white">
                <td className="py-3 px-3 uppercase text-amber-400" colSpan={7}>
                  Total Stock Valuation
                </td>
                <td className="py-3 px-3 text-right text-amber-300 bg-[#122A44] text-sm">
                  {formatPaise(totalClosingValuePaise)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
