import React, { useState, useEffect } from 'react';
import { CapitalAccountsNoteReport } from '../../types/partner';
import { formatPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { useApp } from '../../context/AppContext';
import { SmartDateInput } from '../common/SmartDateInput';
import { ProfitAllocationWizard } from '../partners/ProfitAllocationWizard';
import { CheckCircle2, AlertTriangle, Calculator, Calendar } from 'lucide-react';

export const PartnersCapitalNote: React.FC = () => {
  const { periodTo, currentDate } = useApp();
  const defaultToDate = periodTo || currentDate;
  const [report, setReport] = useState<CapitalAccountsNoteReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [toDate, setToDate] = useState<string>(defaultToDate);
  const [isWizardOpen, setIsWizardOpen] = useState(false);

  useEffect(() => {
    setToDate(defaultToDate);
  }, [defaultToDate]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) return;
      const res = await db.reports.capitalAccountsNote({ toDate });
      if (res?.success && res.data) {
        setReport(res.data);
      }
    } catch (err) {
      console.error('Failed to load capital accounts note', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [toDate]);

  return (
    <div className="flex-1 flex flex-col h-full bg-app text-fg font-sans overflow-hidden">
      {/* Header */}
      <div className="bg-app border-b border-line px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold text-fg tracking-wide">
            {report?.entityType === 'PARTNERSHIP' ? "Partners' Capital Accounts Note" : "Owner's Capital Account Note"}
          </h1>
          <p className="text-xs text-fg-muted">
            ICAI Guidance Note Disclosure Note: Partner capital movements and tie-out check
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-app px-3 py-1 rounded border border-line text-xs text-fg-muted">
            <Calendar className="w-3.5 h-3.5 text-fg-muted shrink-0" />
            <span className="shrink-0">As of:</span>
            <SmartDateInput
              value={toDate}
              referenceDate={currentDate}
              onChange={setToDate}
              ariaLabel="Capital Note As Of Date"
              className="bg-transparent text-fg font-mono focus:outline-none w-28"
            />
          </div>

          <button
            onClick={() => setIsWizardOpen(true)}
            className="flex items-center space-x-2 px-3 py-1.5 bg-success hover:bg-success text-white font-semibold rounded text-xs transition shadow"
          >
            <Calculator className="w-4 h-4" />
            <span>Profit Allocation Wizard</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-6 overflow-y-auto space-y-4">
        {/* Tie-Out Reconciliation Banner */}
        {report && (
          report.isTiedOut ? (
            <div className="p-3 bg-app border border-success rounded-lg flex items-center space-x-3 text-success text-xs">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-success" />
              <div>
                <strong>Reconciled:</strong> Capital Accounts Note closing total ({formatPaise(report.totals.closingBalancePaise)}) perfectly equals Balance Sheet Owners&apos; Fund. Zero difference.
              </div>
            </div>
          ) : (
            <div className="p-3 bg-app border border-danger rounded-lg flex items-center space-x-3 text-danger text-xs">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 text-danger" />
              <div>
                <strong>Reconciliation Discrepancy:</strong> Capital Accounts Note closing total ({formatPaise(report.totals.closingBalancePaise)}) does not tie to Balance Sheet Owners&apos; Fund ({formatPaise(report.ownersFundBalanceSheetPaise)}). Difference: {formatPaise(report.differencePaise)}.
              </div>
            </div>
          )
        )}

        {/* Data Grid */}
        <div className="border border-line rounded-lg overflow-x-auto bg-app shadow">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-app text-fg-muted font-bold border-b border-line">
              <tr>
                <th className="p-3">Partner / Owner</th>
                <th className="p-3 text-right">Profit Ratio</th>
                <th className="p-3 text-right">Opening Balance</th>
                <th className="p-3 text-right">Capital Introduced</th>
                <th className="p-3 text-right">Remuneration</th>
                <th className="p-3 text-right">Interest</th>
                <th className="p-3 text-right text-danger">Withdrawals</th>
                <th className="p-3 text-right text-success">Share of Profit</th>
                <th className="p-3 text-right font-bold text-accent">Closing Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-fg font-mono">
              {loading ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-fg-muted font-sans">
                    Loading Capital Note...
                  </td>
                </tr>
              ) : !report || report.rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-fg-muted font-sans">
                    No partner or capital records found.
                  </td>
                </tr>
              ) : (
                report.rows.map((row) => (
                  <tr key={row.partnerId} className="hover:bg-slate-850 transition">
                    <td className="p-3 font-semibold text-fg font-sans">{row.name}</td>
                    <td className="p-3 text-right text-fg-muted">{(row.profitShareBp / 100).toFixed(2)}%</td>
                    <td className="p-3 text-right text-fg-muted">{formatPaise(row.openingBalancePaise)}</td>
                    <td className="p-3 text-right text-accent">{formatPaise(row.capitalIntroducedPaise)}</td>
                    <td className="p-3 text-right text-accent">{formatPaise(row.remunerationPaise)}</td>
                    <td className="p-3 text-right text-accent">{formatPaise(row.interestPaise)}</td>
                    <td className="p-3 text-right text-danger">
                      {row.withdrawalsPaise > 0 ? `(${formatPaise(row.withdrawalsPaise)})` : formatPaise(0)}
                    </td>
                    <td className="p-3 text-right text-success">{formatPaise(row.shareOfProfitPaise)}</td>
                    <td className="p-3 text-right font-bold text-accent">{formatPaise(row.closingBalancePaise)}</td>
                  </tr>
                ))
              )}
            </tbody>
            {report && report.rows.length > 0 && (
              <tfoot className="bg-app font-bold text-fg border-t border-line font-mono">
                <tr>
                  <td className="p-3 font-sans">Total</td>
                  <td className="p-3 text-right">{(report.totals.profitShareBp / 100).toFixed(2)}%</td>
                  <td className="p-3 text-right">{formatPaise(report.totals.openingBalancePaise)}</td>
                  <td className="p-3 text-right text-accent">{formatPaise(report.totals.capitalIntroducedPaise)}</td>
                  <td className="p-3 text-right text-accent">{formatPaise(report.totals.remunerationPaise)}</td>
                  <td className="p-3 text-right text-accent">{formatPaise(report.totals.interestPaise)}</td>
                  <td className="p-3 text-right text-danger">
                    {report.totals.withdrawalsPaise > 0 ? `(${formatPaise(report.totals.withdrawalsPaise)})` : formatPaise(0)}
                  </td>
                  <td className="p-3 text-right text-success">{formatPaise(report.totals.shareOfProfitPaise)}</td>
                  <td className="p-3 text-right font-bold text-accent">{formatPaise(report.totals.closingBalancePaise)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <ProfitAllocationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onAllocated={fetchReport}
      />
    </div>
  );
};
