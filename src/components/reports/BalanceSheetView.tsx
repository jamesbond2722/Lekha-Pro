import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise } from '../../utils/formatters';
import { generateBalanceSheet } from '../../services/accounting';
import { exportToCsv } from '../../services/tallyXml';
import { Scale, Download, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

export const BalanceSheetView: React.FC = () => {
  const { ledgers, groups, stockItems, vouchers, activeCompany, setActiveView, currentDate } = useApp();
  const [upToDate, setUpToDate] = useState<string>(currentDate);

  const bs = generateBalanceSheet(ledgers, groups, stockItems, vouchers, upToDate);

  const handleExportCsv = () => {
    const headers = ['Side', 'Particulars', 'Amount (Rs)'];
    const rows: (string | number)[][] = [
      ['Liabilities', 'Capital Account', (bs.liabilities.capitalAccountPaise / 100).toFixed(2)],
      ['Liabilities', 'Profit & Loss A/c (Net Profit)', (bs.liabilities.netProfitPaise / 100).toFixed(2)],
      ['Liabilities', 'Loans (Liability)', (bs.liabilities.loansLiabilityPaise / 100).toFixed(2)],
      ['Liabilities', 'Sundry Creditors', (bs.liabilities.sundryCreditorsPaise / 100).toFixed(2)],
      ['Liabilities', 'Duties & Taxes (Output Liability)', (bs.liabilities.dutiesAndTaxesPaise / 100).toFixed(2)],
      ['Liabilities', 'TOTAL LIABILITIES', (bs.liabilities.totalLiabilitiesPaise / 100).toFixed(2)],

      ['Assets', 'Fixed Assets', (bs.assets.fixedAssetsPaise / 100).toFixed(2)],
      ['Assets', 'Investments', (bs.assets.investmentsPaise / 100).toFixed(2)],
      ['Assets', 'Stock-in-Hand (Closing Stock)', (bs.assets.closingStockPaise / 100).toFixed(2)],
      ['Assets', 'Sundry Debtors', (bs.assets.sundryDebtorsPaise / 100).toFixed(2)],
      ['Assets', 'Bank Accounts', (bs.assets.bankAccountsPaise / 100).toFixed(2)],
      ['Assets', 'Cash-in-Hand', (bs.assets.cashInHandPaise / 100).toFixed(2)],
      ['Assets', 'Duties & Taxes (Input Tax Credit)', (bs.assets.dutiesAndTaxesItcPaise / 100).toFixed(2)],
      ['Assets', 'TOTAL ASSETS', (bs.assets.totalAssetsPaise / 100).toFixed(2)],
    ];
    exportToCsv(`BalanceSheet_${activeCompany?.name}_${upToDate}.csv`, headers, rows);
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
              <Scale className="w-5 h-5 text-[#F7B500]" />
              <span>Balance Sheet</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • As at {upToDate}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1.5 bg-[#0F243A] px-2.5 py-1 rounded border border-[#23456C] text-xs font-mono">
            <span className="text-slate-400">As at:</span>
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

      {/* Verification Status */}
      <div className={`p-3 rounded-lg border flex items-center justify-between text-xs font-mono font-semibold ${
        bs.isBalanced
          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
          : 'bg-red-950/40 border-red-800 text-red-300'
      }`}>
        <div className="flex items-center space-x-2">
          {bs.isBalanced ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400" />
          )}
          <span>
            {bs.isBalanced
              ? `✓ Balance Sheet is Balanced: Total Liabilities (${formatPaise(bs.liabilities.totalLiabilitiesPaise)}) = Total Assets (${formatPaise(bs.assets.totalAssetsPaise)})`
              : `✗ Balance Sheet Unbalanced: Difference of ${formatPaise(bs.differencePaise)}`
            }
          </span>
        </div>
      </div>

      {/* Tally T-Format Balance Sheet (Liabilities on Left, Assets on Right) */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="bg-[#183556] px-4 py-2.5 border-b border-[#23456C] flex items-center justify-between">
          <span className="text-xs font-bold uppercase font-mono text-white">
            Horizontal Presentation (Tally Classic Standard)
          </span>
          <span className="text-xs font-mono text-amber-300">Amounts in INR (₹)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#23456C] text-xs">
          {/* LIABILITIES & CAPITAL */}
          <div className="p-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="text-xs font-bold font-mono uppercase text-amber-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                <span>Liabilities & Capital</span>
                <span>Amount (₹)</span>
              </div>

              {/* Capital account */}
              <div className="space-y-1">
                <div className="flex justify-between py-1 font-semibold text-white">
                  <span>Capital Account</span>
                  <span className="font-mono">{formatPaise(bs.liabilities.capitalAccountPaise)}</span>
                </div>
                {bs.liabilities.capitalItems.map((c, i) => (
                  <div key={i} className="flex justify-between text-[11px] text-slate-400 pl-3">
                    <span>• {c.name}</span>
                    <span className="font-mono">{formatPaise(c.amountPaise)}</span>
                  </div>
                ))}
                <div className="flex justify-between py-1 text-emerald-300 pl-3 border-t border-[#16304C]">
                  <span>Add: Net Profit from P&L</span>
                  <span className="font-mono font-semibold">{formatPaise(bs.liabilities.netProfitPaise)}</span>
                </div>
              </div>

              {/* Loans */}
              {bs.liabilities.loansLiabilityPaise > 0 && (
                <div className="flex justify-between py-1 border-t border-[#16304C] text-slate-200">
                  <span className="font-semibold">Loans (Liability)</span>
                  <span className="font-mono">{formatPaise(bs.liabilities.loansLiabilityPaise)}</span>
                </div>
              )}

              {/* Current Liabilities */}
              <div className="border-t border-[#16304C] pt-2 space-y-1">
                <div className="text-[11px] font-bold font-mono uppercase text-slate-400">
                  Current Liabilities
                </div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Sundry Creditors (Trade Payables)</span>
                  <span className="font-mono text-white">{formatPaise(bs.liabilities.sundryCreditorsPaise)}</span>
                </div>
                {bs.liabilities.dutiesAndTaxesPaise > 0 && (
                  <div className="flex justify-between py-1 text-slate-300 pl-3">
                    <span>Duties & Taxes (Net Output Tax)</span>
                    <span className="font-mono text-white">{formatPaise(bs.liabilities.dutiesAndTaxesPaise)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Total Liabilities */}
            <div className="mt-8 pt-3 border-t-2 border-[#F7B500] flex justify-between font-mono font-bold text-sm text-amber-300 bg-[#0E1F33] p-2 rounded">
              <span>Total Liabilities</span>
              <span>{formatPaise(bs.liabilities.totalLiabilitiesPaise)}</span>
            </div>
          </div>

          {/* ASSETS */}
          <div className="p-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="text-xs font-bold font-mono uppercase text-sky-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                <span>Assets & Holdings</span>
                <span>Amount (₹)</span>
              </div>

              {/* Fixed Assets */}
              <div className="space-y-1">
                <div className="flex justify-between py-1 font-semibold text-white">
                  <span>Fixed Assets</span>
                  <span className="font-mono">{formatPaise(bs.assets.fixedAssetsPaise)}</span>
                </div>
              </div>

              {/* Investments */}
              {bs.assets.investmentsPaise > 0 && (
                <div className="flex justify-between py-1 border-t border-[#16304C] text-slate-200">
                  <span className="font-semibold">Investments</span>
                  <span className="font-mono">{formatPaise(bs.assets.investmentsPaise)}</span>
                </div>
              )}

              {/* Current Assets */}
              <div className="border-t border-[#16304C] pt-2 space-y-1">
                <div className="text-[11px] font-bold font-mono uppercase text-slate-400">
                  Current Assets
                </div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Closing Stock-in-Hand</span>
                  <span className="font-mono text-white font-semibold">{formatPaise(bs.assets.closingStockPaise)}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Sundry Debtors (Receivables)</span>
                  <span className="font-mono text-white font-semibold">{formatPaise(bs.assets.sundryDebtorsPaise)}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Bank Accounts</span>
                  <span className="font-mono text-sky-300 font-semibold">{formatPaise(bs.assets.bankAccountsPaise)}</span>
                </div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Cash-in-Hand</span>
                  <span className="font-mono text-emerald-300 font-semibold">{formatPaise(bs.assets.cashInHandPaise)}</span>
                </div>
                {bs.assets.dutiesAndTaxesItcPaise > 0 && (
                  <div className="flex justify-between py-1 text-slate-300 pl-3">
                    <span>GST Input Tax Credit (ITC)</span>
                    <span className="font-mono text-purple-300 font-semibold">{formatPaise(bs.assets.dutiesAndTaxesItcPaise)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Total Assets */}
            <div className="mt-8 pt-3 border-t-2 border-[#F7B500] flex justify-between font-mono font-bold text-sm text-sky-300 bg-[#0E1F33] p-2 rounded">
              <span>Total Assets</span>
              <span>{formatPaise(bs.assets.totalAssetsPaise)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
