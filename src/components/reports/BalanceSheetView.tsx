import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { Scale, Download, ArrowLeft, CheckCircle2, AlertCircle, ToggleLeft, ToggleRight } from 'lucide-react';
import { IcaiVerticalBalanceSheet } from './IcaiVerticalBalanceSheet';
import { getLekhaDb } from '../../services/storage';
import { IcaiBalanceSheetResult } from '../../../electron/engine/reports/icaiReports';
import { BsView, EMPTY_BS } from './reportViewModels';

export const BalanceSheetView: React.FC = () => {
  const {
    ledgers,
    vouchers,
    activeCompany,
    setActiveView,
    currentDate,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen,
    openTab
  } = useApp();
  const [mode, setMode] = useState<'icai' | 'tformat'>('icai');
  const [icaiData, setIcaiData] = useState<IcaiBalanceSheetResult | null>(null);
  const [bs, setBs] = useState<BsView>(EMPTY_BS);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [expandedLines, setExpandedLines] = useState<Set<string>>(new Set(['BS.L.OF', 'BS.L.C', 'BS.A.C']));

  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  // Both formats come from the database engine, never from the screen.
  useEffect(() => {
    let isMounted = true;
    const db = getLekhaDb();

    if (!db?.reports?.balanceSheet) {
      setEngineError('The database is not connected, so the Balance Sheet cannot be calculated. Restart LekhaPro and open the company again.');
      return;
    }

    db.reports
      .balanceSheet({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!isMounted) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Balance Sheet.');
        setBs(res.data);
        setEngineError(null);
      })
      .catch((err: any) => {
        if (isMounted) setEngineError(err?.message || String(err));
      });

    if (db.reports.icaiBalanceSheet) {
      db.reports
        .icaiBalanceSheet({ fromDate: fromDate || undefined, toDate })
        .then((res: any) => {
          if (isMounted && res?.success && res.data) setIcaiData(res.data);
        })
        .catch(() => undefined);
    }

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate, vouchers.length, ledgers.length]);

  const toggleExpand = (lineCode: string) => {
    setExpandedLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineCode)) next.delete(lineCode);
      else next.add(lineCode);
      return next;
    });
  };

  const handleExportCsv = () => {
    const headers = ['Format', 'Particulars', 'Amount (Rs)'];
    const rows = (icaiData?.lines || []).map((l) => [
      mode.toUpperCase(),
      l.label,
      (l.currentAmountPaise / 100).toFixed(2)
    ]);
    exportToCsv(`BalanceSheet_${activeCompany?.name}_as_at_${toDate}.csv`, headers, rows);
  };

  const unmappedCount = icaiData?.unmappedAccounts?.length || 0;

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#0A192F] text-slate-100">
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
              <span>Balance Sheet ({mode === 'icai' ? 'ICAI Vertical' : 'T-Format Horizontal'})</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • As at {formatDateToDisplay(toDate)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Mode Switcher */}
          <button
            onClick={() => setMode((m) => (m === 'icai' ? 'tformat' : 'icai'))}
            className="flex items-center space-x-1.5 bg-[#1B3A5B] hover:bg-[#254F7C] text-[#F7B500] border border-[#2C4F76] px-3 py-1.5 rounded text-xs font-mono font-bold"
            title="Toggle View Mode"
          >
            {mode === 'icai' ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
            <span>View: {mode === 'icai' ? 'ICAI Format' : 'T-Format'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPeriodModalOpen(true)}
            className="flex items-center space-x-1.5 bg-surface hover:bg-app px-2.5 py-1 rounded border border-line text-xs font-mono text-fg"
            title="Change the reporting period (Ctrl+F2)"
          >
            <span className="text-fg-muted">As at:</span>
            <span>{formatDateToDisplay(toDate)}</span>
            <span className="text-xs bg-app text-fg-muted px-1 rounded">Ctrl+F2</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="flex items-center space-x-1.5 bg-[#122A46] hover:bg-[#16385F] text-slate-200 px-3 py-1.5 rounded text-xs font-medium border border-[#2C4F76]"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {engineError && (
        <div role="alert" className="p-3 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">
          {engineError}
        </div>
      )}

      {/* Unmapped Accounts Warning Banner */}
      {unmappedCount > 0 && (
        <div className="p-3 rounded-lg border bg-rose-950/80 border-rose-700 text-rose-200 flex items-center justify-between text-xs font-mono font-bold">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <span>⚠ Unmapped Accounts: {unmappedCount} (Blocks financial year finalisation until mapped)</span>
          </div>
          <span className="text-xs underline cursor-pointer">View Unmapped List</span>
        </div>
      )}

      {/* Verification Status */}
      <div className={`p-2.5 rounded-lg border flex items-center justify-between text-xs font-mono font-semibold ${
        (icaiData?.isBalanced ?? bs.isBalanced)
          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
          : 'bg-red-950/40 border-red-800 text-red-300'
      }`}>
        <div className="flex items-center space-x-2">
          {(icaiData?.isBalanced ?? bs.isBalanced) ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400" />
          )}
          <span>
            {(icaiData?.isBalanced ?? bs.isBalanced)
              ? `✓ Balance Sheet is Balanced: Total Liabilities (${formatPaise(icaiData?.totalEquityAndLiabilitiesPaise ?? bs.liabilities.totalLiabilitiesPaise)}) = Total Assets (${formatPaise(icaiData?.totalAssetsPaise ?? bs.assets.totalAssetsPaise)})`
              : `✗ Balance Sheet Unbalanced: Difference of ${formatPaise(icaiData?.differencePaise ?? bs.differencePaise)}`
            }
          </span>
        </div>
      </div>

      {/* Main Presentation View */}
      {mode === 'icai' && icaiData ? (
        <IcaiVerticalBalanceSheet
          lines={icaiData.lines}
          expandedLines={expandedLines}
          toggleExpand={toggleExpand}
          onDrillDown={(name) => openTab('daybook', `${name} (Ledger)`)}
        />
      ) : (
        /* Horizontal Tally Classic T-Format */
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
          <div className="bg-[#183556] px-4 py-2 border-b border-[#23456C] flex items-center justify-between">
            <span className="text-xs font-bold uppercase font-mono text-white">
              Horizontal Presentation (Tally Classic Standard)
            </span>
            <span className="text-xs font-mono text-amber-300">Amounts in INR (₹)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#23456C] text-xs">
            {/* Liabilities */}
            <div className="p-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="text-xs font-bold font-mono uppercase text-amber-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                  <span>Liabilities & Capital</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="flex justify-between py-1 font-semibold text-white">
                  <span>Capital Account</span>
                  <span className="font-mono">{formatPaise(bs.liabilities.capitalAccountPaise)}</span>
                </div>
                <div className="flex justify-between py-1 text-emerald-300 pl-3 border-t border-[#16304C]">
                  <span>Add: Net Profit from P&L</span>
                  <span className="font-mono font-semibold">{formatPaise(bs.liabilities.netProfitPaise)}</span>
                </div>
                {bs.liabilities.loansLiabilityPaise > 0 && (
                  <div className="flex justify-between py-1 border-t border-[#16304C] text-slate-200">
                    <span className="font-semibold">Loans (Liability)</span>
                    <span className="font-mono">{formatPaise(bs.liabilities.loansLiabilityPaise)}</span>
                  </div>
                )}
                <div className="border-t border-[#16304C] pt-2 space-y-1">
                  <div className="text-xs font-bold font-mono uppercase text-slate-400">Current Liabilities</div>
                  <div className="flex justify-between py-1 text-slate-300 pl-3">
                    <span>Sundry Creditors (Trade Payables)</span>
                    <span className="font-mono text-white">{formatPaise(bs.liabilities.sundryCreditorsPaise)}</span>
                  </div>
                  {bs.liabilities.dutiesAndTaxesPaise > 0 && (
                    <div className="flex justify-between py-1 text-slate-300 pl-3">
                      <span>Duties & Taxes (Output Tax)</span>
                      <span className="font-mono text-white">{formatPaise(bs.liabilities.dutiesAndTaxesPaise)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-3 border-t-2 border-[#F7B500] flex justify-between font-mono font-bold text-sm text-amber-300 bg-[#0E1F33] p-2 rounded">
                <span>Total Liabilities</span>
                <span>{formatPaise(bs.liabilities.totalLiabilitiesPaise)}</span>
              </div>
            </div>

            {/* Assets */}
            <div className="p-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="text-xs font-bold font-mono uppercase text-sky-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                  <span>Assets & Holdings</span>
                  <span>Amount (₹)</span>
                </div>
                <div className="flex justify-between py-1 font-semibold text-white">
                  <span>Fixed Assets</span>
                  <span className="font-mono">{formatPaise(bs.assets.fixedAssetsPaise)}</span>
                </div>
                <div className="border-t border-[#16304C] pt-2 space-y-1">
                  <div className="text-xs font-bold font-mono uppercase text-slate-400">Current Assets</div>
                  <div className="flex justify-between py-1 text-slate-300 pl-3">
                    <span>Stock-in-Hand (Closing Stock)</span>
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
                </div>
              </div>

              <div className="mt-6 pt-3 border-t-2 border-[#F7B500] flex justify-between font-mono font-bold text-sm text-sky-300 bg-[#0E1F33] p-2 rounded">
                <span>Total Assets</span>
                <span>{formatPaise(bs.assets.totalAssetsPaise)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
