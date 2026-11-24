import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, formatDateToDisplay } from '../../utils/formatters';
import { TrialBalanceItem } from '../../services/accounting';
import { exportToCsv } from '../../services/tallyXml';
import { KeyboardList } from '../common/KeyboardList';
import { FileSpreadsheet, Download, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

export const TrialBalanceView: React.FC = () => {
  const { 
    activeCompany, 
    setActiveView, 
    currentDate, 
    openTab,
    periodFrom,
    periodTo,
    setIsPeriodModalOpen
  } = useApp();

  // The period comes from the one shared store (Ctrl+F2). Before a period is
  // set, a position report is "as on" the working date.
  const fromDate = periodFrom || activeCompany?.financialYearStart || '';
  const toDate = periodTo || currentDate;

  const empty = {
    items: [] as TrialBalanceItem[],
    totalOpeningDrPaise: 0,
    totalOpeningCrPaise: 0,
    totalDebitPaise: 0,
    totalCreditPaise: 0,
    totalClosingDrPaise: 0,
    totalClosingCrPaise: 0,
    isBalanced: true
  };

  // The Trial Balance is calculated by the database engine, never in the screen.
  const [data, setData] = useState<typeof empty | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const db = (window as any).lekhaDb;

    if (!db?.reports?.trialBalance) {
      setError('The database is not connected, so the Trial Balance cannot be calculated. Restart LekhaPro and open the company again.');
      setLoading(false);
      return;
    }

    setLoading(true);
    db.reports
      .trialBalance({ fromDate: fromDate || undefined, toDate })
      .then((res: any) => {
        if (cancelled) return;
        if (!res?.success) throw new Error(res?.error || 'The database could not calculate the Trial Balance.');
        setData(res.data);
        setError(null);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate]);

  const report = data || empty;

  const handleDrillDown = (item: TrialBalanceItem) => {
    openTab('daybook', `${item.ledgerName} (Ledger)`);
  };

  const handleExportCsv = () => {
    const headers = ['Ledger Name', 'Group', 'Opening Dr (Rs)', 'Opening Cr (Rs)', 'Debit Movement (Rs)', 'Credit Movement (Rs)', 'Closing Dr (Rs)', 'Closing Cr (Rs)'];
    const rows = report.items.map(item => [
      item.ledgerName,
      item.groupName,
      item.openingType === 'Dr' ? (item.openingPaise / 100).toFixed(2) : '0.00',
      item.openingType === 'Cr' ? (item.openingPaise / 100).toFixed(2) : '0.00',
      (item.debitPaise / 100).toFixed(2),
      (item.creditPaise / 100).toFixed(2),
      (item.closingDrPaise / 100).toFixed(2),
      (item.closingCrPaise / 100).toFixed(2)
    ]);

    // Total row
    rows.push([
      'TOTAL',
      '',
      (report.totalOpeningDrPaise / 100).toFixed(2),
      (report.totalOpeningCrPaise / 100).toFixed(2),
      (report.totalDebitPaise / 100).toFixed(2),
      (report.totalCreditPaise / 100).toFixed(2),
      (report.totalClosingDrPaise / 100).toFixed(2),
      (report.totalClosingCrPaise / 100).toFixed(2)
    ]);

    exportToCsv(`TrialBalance_${activeCompany?.name}_${fromDate}_to_${toDate}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#0A192F] text-slate-100">
      {/* Header bar */}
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
              <FileSpreadsheet className="w-5 h-5 text-[#F7B500]" />
              <span>Trial Balance</span>
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              {activeCompany?.name} • {fromDate
                ? `From ${formatDateToDisplay(fromDate)} to ${formatDateToDisplay(toDate)}`
                : `As on ${formatDateToDisplay(toDate)}`} • ↑↓ navigate, Enter to drill down, Esc to go back
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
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
                : `As on ${formatDateToDisplay(toDate)}`}
            </span>
            <span className="text-xs bg-app text-fg-muted px-1 rounded">Ctrl+F2</span>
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

      {error && (
        <div role="alert" className="p-3 rounded-lg border border-danger bg-surface text-danger text-xs font-semibold">
          {error}
        </div>
      )}
      {loading && !error && (
        <div className="p-2 text-xs text-fg-muted font-mono">Calculating the Trial Balance from the database...</div>
      )}

      {/* Verification status banner */}
      <div className={`p-3 rounded-lg border flex items-center justify-between text-xs font-mono font-semibold ${
        report.isBalanced
          ? 'bg-emerald-950/40 border-emerald-800 text-emerald-300'
          : 'bg-red-950/40 border-red-800 text-red-300'
      }`}>
        <div className="flex items-center space-x-2">
          {report.isBalanced ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400" />
          )}
          <span>
            {report.isBalanced
              ? `✓ Trial Balance is 100% Balanced: Total Debits (${formatPaise(report.totalClosingDrPaise)}) = Total Credits (${formatPaise(report.totalClosingCrPaise)})`
              : `✗ Trial Balance is Unbalanced: Debits (${formatPaise(report.totalClosingDrPaise)}) ≠ Credits (${formatPaise(report.totalClosingCrPaise)})`
            }
          </span>
        </div>
        <span className="text-slate-400">Total Ledgers: {report.items.length}</span>
      </div>

      {/* Trial Balance Table */}
      <div className="bg-[#10243C] border border-[#23456C] rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#183556] border-b border-[#23456C] text-xs font-mono text-slate-300 uppercase">
                <th className="py-2.5 px-3">Particulars (Ledger)</th>
                <th className="py-2.5 px-2">Group</th>
                <th className="py-2.5 px-2 text-right">Debit Movement</th>
                <th className="py-2.5 px-2 text-right">Credit Movement</th>
                <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Closing Debit (₹)</th>
                <th className="py-2.5 px-3 text-right bg-[#142D4A] text-amber-300">Closing Credit (₹)</th>
              </tr>
            </thead>
            <KeyboardList
              as="tbody"
              className="divide-y divide-[#17304D]"
              items={report.items}
              getKey={(item) => item.ledgerId}
              getText={(item) => item.ledgerName}
              onEnter={handleDrillDown}
              onEsc={() => setActiveView('dashboard')}
              renderItem={(item, idx, isSelected) => (
                <tr
                  key={item.ledgerId}
                  className={`cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#1D4573] ring-1 ring-[#F7B500] font-semibold text-white'
                      : 'hover:bg-[#142C48]'
                  }`}
                >
                  <td className="py-2 px-3 text-white flex items-center gap-1.5">
                    {isSelected && <span className="text-[#F7B500] font-bold">▶</span>}
                    <span>{item.ledgerName}</span>
                  </td>
                  <td className="py-2 px-2 text-slate-400 text-xs">
                    {item.groupName}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                    {item.debitPaise > 0 ? formatPaise(item.debitPaise, false) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-slate-300">
                    {item.creditPaise > 0 ? formatPaise(item.creditPaise, false) : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-sky-300 bg-[#0F2236]/60">
                    {item.closingDrPaise > 0 ? formatPaise(item.closingDrPaise, false) : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-emerald-300 bg-[#0F2236]/60">
                    {item.closingCrPaise > 0 ? formatPaise(item.closingCrPaise, false) : '-'}
                  </td>
                </tr>
              )}
            />
            <tfoot>
              <tr className="bg-[#16385F] border-t-2 border-[#F7B500] font-mono font-bold text-xs text-white">
                <td className="py-3 px-3 uppercase text-amber-400" colSpan={2}>
                  Total
                </td>
                <td className="py-3 px-2 text-right text-slate-200">
                  {formatPaise(report.totalDebitPaise, false)}
                </td>
                <td className="py-3 px-2 text-right text-slate-200">
                  {formatPaise(report.totalCreditPaise, false)}
                </td>
                <td className="py-3 px-3 text-right text-sky-300 bg-[#142D4A]">
                  {formatPaise(report.totalClosingDrPaise)}
                </td>
                <td className="py-3 px-3 text-right text-emerald-300 bg-[#142D4A]">
                  {formatPaise(report.totalClosingCrPaise)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
