import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { generateProfitAndLoss } from '../../services/accounting';
import { exportToCsv } from '../../services/tallyXml';
import { BarChart3, Download, ArrowLeft, TrendingUp, TrendingDown } from 'lucide-react';

export const ProfitAndLossView: React.FC = () => {
  const { ledgers, groups, stockItems, vouchers, activeCompany, setActiveView, currentDate } = useApp();
  const [upToDate, setUpToDate] = useState<string>(currentDate);

  const pnl = generateProfitAndLoss(ledgers, groups, stockItems, vouchers, upToDate);

  const handleExportCsv = () => {
    const headers = ['Category', 'Particulars', 'Amount (Rs)'];
    const rows: (string | number)[][] = [
      ['Trading Account', 'Sales', (pnl.salesTotalPaise / 100).toFixed(2)],
      ['Trading Account', 'Closing Stock', (pnl.closingStockPaise / 100).toFixed(2)],
      ['Trading Account', 'Less: Opening Stock', -(pnl.openingStockPaise / 100).toFixed(2)],
      ['Trading Account', 'Less: Purchases', -(pnl.purchasesTotalPaise / 100).toFixed(2)],
      ['Trading Account', 'Less: Direct Expenses', -(pnl.directExpensesPaise / 100).toFixed(2)],
      ['Trading Account', 'GROSS PROFIT', (pnl.grossProfitPaise / 100).toFixed(2)],
      ['Income Statement', 'Indirect Incomes', (pnl.indirectIncomesPaise / 100).toFixed(2)],
      ['Income Statement', 'Less: Indirect Expenses', -(pnl.indirectExpensesPaise / 100).toFixed(2)],
      ['Income Statement', 'NET PROFIT', (pnl.netProfitPaise / 100).toFixed(2)],
    ];
    exportToCsv(`ProfitAndLoss_${activeCompany?.name}_${upToDate}.csv`, headers, rows);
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
              <BarChart3 className="w-5 h-5 text-[#F7B500]" />
              <span>Profit & Loss A/c</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • For the period ending {upToDate}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1.5 bg-[#0F243A] px-2.5 py-1 rounded border border-[#23456C] text-xs font-mono">
            <span className="text-slate-400">Up To:</span>
            <input
              type="date"
              value={upToDate}
              onChange={(e) => setUpToDate(e.target.value)}
              className="bg-transparent text-white focus:outline-none"
            />
          </div>

          <button
            onClick={handleExportCsv}
            className="flex items-center space-x-1.5 bg-[#122A46] hover:bg-[#16385F] text-slate-200 hover:text-white px-3 py-1.5 rounded text-xs font-medium border border-[#2C4F76]"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-4">
          <span className="text-xs font-semibold text-slate-400 uppercase font-mono">Revenue from Operations</span>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">
            {formatPaise(pnl.salesTotalPaise)}
          </div>
        </div>

        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-4">
          <span className="text-xs font-semibold text-slate-400 uppercase font-mono">Gross Profit</span>
          <div className="text-2xl font-bold font-mono text-amber-400 mt-1">
            {formatPaise(pnl.grossProfitPaise)}
          </div>
        </div>

        <div className="bg-[#10243C] border border-[#23456C] rounded-lg p-4">
          <span className="text-xs font-semibold text-slate-400 uppercase font-mono">Net Profit</span>
          <div className={`text-2xl font-bold font-mono mt-1 ${pnl.netProfitPaise >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatPaise(pnl.netProfitPaise)}
          </div>
        </div>
      </div>

      {/* Classic Tally Two-Column P&L Table (Debits on left, Credits on right) */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#183556] px-4 py-2.5 border-b border-[#23456C] flex items-center justify-between">
          <span className="text-xs font-bold uppercase font-mono text-white">
            Trading & Profit & Loss Statement (T-Format)
          </span>
          <span className="text-xs font-mono text-amber-300">Amounts in INR (₹)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#23456C] text-xs">
          {/* Left Column: Debits (Opening Stock, Purchases, Direct & Indirect Expenses) */}
          <div className="p-4 space-y-4">
            <div className="text-xs font-bold font-mono uppercase text-rose-400 border-b border-[#1E3A5F] pb-1">
              Expenses & Outflows (Dr)
            </div>

            {/* Trading debit items */}
            <div className="space-y-2">
              <div className="flex justify-between py-1 border-b border-[#16304C]">
                <span className="text-slate-300 font-semibold">Opening Stock</span>
                <span className="font-mono text-white">{formatPaise(pnl.openingStockPaise)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-[#16304C]">
                <div>
                  <span className="text-slate-300 font-semibold">Purchase Accounts</span>
                  {pnl.purchaseItems.map((p, idx) => (
                    <div key={idx} className="text-[11px] text-slate-400 pl-2">• {p.name}</div>
                  ))}
                </div>
                <span className="font-mono text-white">{formatPaise(pnl.purchasesTotalPaise)}</span>
              </div>

              {pnl.directExpensesPaise > 0 && (
                <div className="flex justify-between py-1 border-b border-[#16304C]">
                  <span className="text-slate-300">Direct Expenses</span>
                  <span className="font-mono text-white">{formatPaise(pnl.directExpensesPaise)}</span>
                </div>
              )}

              {pnl.grossProfitPaise > 0 && (
                <div className="flex justify-between py-1.5 border-b-2 border-amber-500/50 text-amber-300 font-bold bg-[#142A44] px-2 rounded">
                  <span>Gross Profit c/d</span>
                  <span className="font-mono">{formatPaise(pnl.grossProfitPaise)}</span>
                </div>
              )}
            </div>

            {/* Indirect Expenses */}
            <div className="pt-2">
              <div className="text-[11px] font-bold font-mono uppercase text-slate-400 pb-1">
                Indirect Expenses
              </div>
              <div className="space-y-1.5">
                {pnl.indirectExpenseItems.length === 0 ? (
                  <div className="text-[11px] text-slate-400 italic">No indirect expenses recorded.</div>
                ) : (
                  pnl.indirectExpenseItems.map((exp, idx) => (
                    <div key={idx} className="flex justify-between py-1 border-b border-[#16304C]">
                      <span className="text-slate-300">{exp.name}</span>
                      <span className="font-mono text-white">{formatPaise(exp.amountPaise)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Net profit row */}
            {pnl.netProfitPaise >= 0 && (
              <div className="flex justify-between py-2 bg-emerald-950/40 border border-emerald-800 px-3 rounded text-emerald-300 font-bold font-mono">
                <span>Net Profit Transferred to Capital</span>
                <span>{formatPaise(pnl.netProfitPaise)}</span>
              </div>
            )}
          </div>

          {/* Right Column: Credits (Sales, Closing Stock, Incomes) */}
          <div className="p-4 space-y-4">
            <div className="text-xs font-bold font-mono uppercase text-emerald-400 border-b border-[#1E3A5F] pb-1">
              Incomes & Inflows (Cr)
            </div>

            <div className="space-y-2">
              <div className="flex justify-between py-1 border-b border-[#16304C]">
                <div>
                  <span className="text-slate-300 font-semibold">Sales Accounts</span>
                  {pnl.salesItems.map((s, idx) => (
                    <div key={idx} className="text-[11px] text-slate-400 pl-2">• {s.name}</div>
                  ))}
                </div>
                <span className="font-mono text-white">{formatPaise(pnl.salesTotalPaise)}</span>
              </div>

              <div className="flex justify-between py-1 border-b border-[#16304C]">
                <span className="text-slate-300 font-semibold">Closing Stock (Valuation)</span>
                <span className="font-mono text-white">{formatPaise(pnl.closingStockPaise)}</span>
              </div>

              {pnl.directIncomesPaise > 0 && (
                <div className="flex justify-between py-1 border-b border-[#16304C]">
                  <span className="text-slate-300">Direct Incomes</span>
                  <span className="font-mono text-white">{formatPaise(pnl.directIncomesPaise)}</span>
                </div>
              )}

              {pnl.grossProfitPaise > 0 && (
                <div className="flex justify-between py-1.5 border-b-2 border-amber-500/50 text-amber-300 font-bold bg-[#142A44] px-2 rounded">
                  <span>Gross Profit b/d</span>
                  <span className="font-mono">{formatPaise(pnl.grossProfitPaise)}</span>
                </div>
              )}
            </div>

            {/* Indirect Incomes */}
            <div className="pt-2">
              <div className="text-[11px] font-bold font-mono uppercase text-slate-400 pb-1">
                Indirect Incomes
              </div>
              <div className="space-y-1.5">
                {pnl.indirectIncomeItems.length === 0 ? (
                  <div className="text-[11px] text-slate-400 italic">No indirect incomes recorded.</div>
                ) : (
                  pnl.indirectIncomeItems.map((inc, idx) => (
                    <div key={idx} className="flex justify-between py-1 border-b border-[#16304C]">
                      <span className="text-slate-300">{inc.name}</span>
                      <span className="font-mono text-white">{formatPaise(inc.amountPaise)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Net loss row if negative */}
            {pnl.netProfitPaise < 0 && (
              <div className="flex justify-between py-2 bg-rose-950/40 border border-rose-800 px-3 rounded text-rose-300 font-bold font-mono">
                <span>Net Loss</span>
                <span>{formatPaise(Math.abs(pnl.netProfitPaise))}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
