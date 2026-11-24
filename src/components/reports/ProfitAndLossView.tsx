import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { exportToCsv } from '../../services/tallyXml';
import { BarChart3, Download, ArrowLeft, TrendingUp, TrendingDown, ToggleLeft, ToggleRight } from 'lucide-react';
import { IcaiVerticalProfitAndLoss } from './IcaiVerticalProfitAndLoss';
import { getLekhaDb } from '../../services/storage';
import { IcaiProfitAndLossResult } from '../../../electron/engine/reports/icaiReports';
import { PnlView, EMPTY_PNL } from './reportViewModels';

export const ProfitAndLossView: React.FC = () => {
  const {
    ledgers,
    vouchers,
    activeCompany,
    setActiveView,
    currentDate,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen
  } = useApp();
  const [mode, setMode] = useState<'icai' | 'tformat'>('icai');
  const [icaiData, setIcaiData] = useState<IcaiProfitAndLossResult | null>(null);
  const [pnl, setPnl] = useState<PnlView>(EMPTY_PNL);
  const [engineError, setEngineError] = useState<string | null>(null);

  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  // Both formats come from the database engine, never from the screen.
  useEffect(() => {
    let isMounted = true;
    const db = getLekhaDb();

    if (!db?.reports?.pnl) {
      setEngineError('The database is not connected, so the Profit and Loss cannot be calculated. Restart LekhaPro and open the company again.');
      return;
    }

    db.reports
      .pnl({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (!isMounted) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Profit and Loss.');
        setPnl(res.data);
        setEngineError(null);
      })
      .catch((err: any) => {
        if (isMounted) setEngineError(err?.message || String(err));
      });

    if (db.reports.icaiPnl) {
      db.reports
        .icaiPnl({ fromDate: fromDate || undefined, toDate })
        .then((res: any) => {
          if (isMounted && res?.success && res.data) setIcaiData(res.data);
        })
        .catch(() => undefined);
    }

    return () => {
      isMounted = false;
    };
  }, [fromDate, toDate, vouchers.length, ledgers.length]);

  const handleExportCsv = () => {
    const headers = ['Category', 'Particulars', 'Amount (Rs)'];
    const rows = (icaiData?.lines || []).map((l) => [
      mode.toUpperCase(),
      l.label,
      (l.currentAmountPaise / 100).toFixed(2)
    ]);
    exportToCsv(`ProfitAndLoss_${activeCompany?.name}_${fromDate}_to_${toDate}.csv`, headers, rows);
  };

  const netProfit = icaiData?.netProfitPaise ?? pnl.netProfitPaise;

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
              <BarChart3 className="w-5 h-5 text-[#F7B500]" />
              <span>Profit & Loss ({mode === 'icai' ? 'ICAI Vertical' : 'T-Format Horizontal'})</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • {fromDate
                ? `From ${formatDateToDisplay(fromDate)} to ${formatDateToDisplay(toDate)}`
                : `For the period ending ${formatDateToDisplay(toDate)}`}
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
            <span className="text-fg-muted">Period:</span>
            <span>
              {fromDate
                ? `${formatDateToDisplay(fromDate)} to ${formatDateToDisplay(toDate)}`
                : `For the period ending ${formatDateToDisplay(toDate)}`}
            </span>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <div className="text-xs text-slate-400 font-mono uppercase">Revenue from Operations</div>
          <div className="text-xl font-bold font-mono text-white mt-1">
            {formatPaise(pnl.salesTotalPaise)}
          </div>
        </div>
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <div className="text-xs text-slate-400 font-mono uppercase">Gross Profit</div>
          <div className="text-xl font-bold font-mono text-sky-400 mt-1">
            {formatPaise(pnl.grossProfitPaise)}
          </div>
        </div>
        <div className="bg-[#10243C] p-3 rounded-lg border border-[#23456C]">
          <div className="text-xs text-slate-400 font-mono uppercase flex items-center justify-between">
            <span>Net Profit / (Loss)</span>
            {netProfit >= 0 ? <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-400" />}
          </div>
          <div className={`text-xl font-bold font-mono mt-1 ${netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatPaise(netProfit)}
          </div>
        </div>
      </div>

      {/* Presentation Views */}
      {mode === 'icai' && icaiData ? (
        <IcaiVerticalProfitAndLoss lines={icaiData.lines} />
      ) : (
        /* Horizontal Tally Classic T-Format */
        <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
          <div className="bg-[#183556] px-4 py-2 border-b border-[#23456C] flex items-center justify-between">
            <span className="text-xs font-bold uppercase font-mono text-white">Trading & Profit / Loss Statement</span>
            <span className="text-xs font-mono text-amber-300">Horizontal T-Format (₹)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#23456C] text-xs">
            {/* Dr: Expenses */}
            <div className="p-4 space-y-3">
              <div className="text-xs font-bold font-mono uppercase text-amber-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                <span>Expenses & Debits</span>
                <span>Amount (₹)</span>
              </div>
              <div className="flex justify-between py-1 text-slate-300">
                <span>Opening Stock</span>
                <span className="font-mono text-white">{formatPaise(pnl.openingStockPaise)}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-300">
                <span>Purchases</span>
                <span className="font-mono text-white">{formatPaise(pnl.purchasesTotalPaise)}</span>
              </div>
              {pnl.directExpensesPaise > 0 && (
                <div className="flex justify-between py-1 text-slate-300">
                  <span>Direct Expenses</span>
                  <span className="font-mono text-white">{formatPaise(pnl.directExpensesPaise)}</span>
                </div>
              )}
              {pnl.grossProfitPaise > 0 && (
                <div className="flex justify-between py-1 font-bold text-sky-300 border-t border-[#1E3A5F]">
                  <span>Gross Profit c/d</span>
                  <span className="font-mono">{formatPaise(pnl.grossProfitPaise)}</span>
                </div>
              )}
              <div className="border-t border-[#1E3A5F] pt-2 space-y-1">
                <div className="text-xs font-bold font-mono uppercase text-slate-400">Indirect Expenses</div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Administrative & Other Expenses</span>
                  <span className="font-mono text-white">{formatPaise(pnl.indirectExpensesPaise)}</span>
                </div>
              </div>
              {netProfit >= 0 && (
                <div className="mt-4 pt-2 border-t-2 border-[#F7B500] flex justify-between font-mono font-bold text-sm text-emerald-300 bg-[#0E1F33] p-2 rounded">
                  <span>Nett Profit</span>
                  <span>{formatPaise(netProfit)}</span>
                </div>
              )}
            </div>

            {/* Cr: Income */}
            <div className="p-4 space-y-3">
              <div className="text-xs font-bold font-mono uppercase text-sky-300 border-b border-[#1E3A5F] pb-1 flex justify-between">
                <span>Incomes & Credits</span>
                <span>Amount (₹)</span>
              </div>
              <div className="flex justify-between py-1 text-slate-300">
                <span>Sales Accounts</span>
                <span className="font-mono text-white">{formatPaise(pnl.salesTotalPaise)}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-300">
                <span>Closing Stock</span>
                <span className="font-mono text-white">{formatPaise(pnl.closingStockPaise)}</span>
              </div>
              {pnl.grossProfitPaise > 0 && (
                <div className="flex justify-between py-1 font-bold text-sky-300 border-t border-[#1E3A5F]">
                  <span>Gross Profit b/d</span>
                  <span className="font-mono">{formatPaise(pnl.grossProfitPaise)}</span>
                </div>
              )}
              <div className="border-t border-[#1E3A5F] pt-2 space-y-1">
                <div className="text-xs font-bold font-mono uppercase text-slate-400">Indirect Incomes</div>
                <div className="flex justify-between py-1 text-slate-300 pl-3">
                  <span>Other Indirect Incomes</span>
                  <span className="font-mono text-white">{formatPaise(pnl.indirectIncomesPaise)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
