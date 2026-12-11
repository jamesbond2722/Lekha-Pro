/**
 * LekhaPro: Phase 8B — Ledger Monthly / Period Summary Report
 * Uses Phase 8A `period_buckets` engine, reusable `ChangeViewControl` (Ctrl+H),
 * and clickable `PeriodBucketBarChart`. Clicking any bar or pressing Enter on a row
 * opens `ledgerStatement` for that exact period bucket.
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import { buildLedgerBucketsExcelSpec, downloadPeriodBucketXlsx } from '../../shared/periodBucketExportBuilder';
import { useApp } from '../../context/AppContext';
import { executeReportQuery } from '../../services/reportService';
import { formatPaise } from '../../utils/formatters';
import { ChangeViewControl, type RelatedReportLink } from './ChangeViewControl';
import { useReportChangeView } from './useReportChangeView';
import { PeriodBucketBarChart, type BucketChartPoint } from './PeriodBucketBarChart';
import type { LedgerPeriodBucketsResult } from '../../../electron/engine/reports/periodBucketsEngine';

export const LedgerMonthlySummaryView: React.FC = () => {
  const { activeCompany, activeTab, ledgers, openTab } = useApp();
  const initialLedgerId = activeTab?.metadata?.ledgerId || ledgers[0]?.id || '';
  const [ledgerId, setLedgerId] = useState<string>(initialLedgerId);
  const [fromDate, setFromDate] = useState<string>(activeCompany?.financialYearStart || '2026-04-01');
  const [toDate, setToDate] = useState<string>(activeCompany?.financialYearEnd || '2027-03-31');
  const [result, setResult] = useState<LedgerPeriodBucketsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { state: viewState, loaded: prefsLoaded, update: updateView } = useReportChangeView('ledgerMonthlySummary', {
    granularity: 'monthly',
    voucherType: ''
  });

  useEffect(() => {
    if (!ledgerId && ledgers.length > 0) {
      setLedgerId(ledgers[0].id);
    }
  }, [ledgerId, ledgers]);

  const loadSummary = useCallback(async () => {
    if (!ledgerId || !prefsLoaded) return;
    setLoading(true);
    setError(null);
    try {
      const res = await executeReportQuery('period_buckets', {
        targetKind: 'ledger',
        ledgerId,
        granularity: viewState.granularity,
        voucherType: viewState.voucherType || undefined,
        fromDate,
        toDate
      } as any);
      setResult((res as any)?.metadata?.raw ?? (res as any)?.raw ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [ledgerId, prefsLoaded, viewState.granularity, viewState.voucherType, fromDate, toDate]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const selectedLedger = useMemo(() => ledgers.find((l) => l.id === ledgerId), [ledgers, ledgerId]);

  const openBucketVouchers = (pt: { fromDate: string; toDate: string; bucketLabel: string }) => {
    openTab('ledgerStatement', `${selectedLedger?.name || 'Ledger'} (${pt.bucketLabel})`, {
      ledgerId,
      fromDate: pt.fromDate,
      toDate: pt.toDate,
      voucherType: viewState.voucherType || undefined
    });
  };

  const relatedReports: RelatedReportLink[] = [
    {
      id: 'voucher_details',
      label: 'Voucher Details',
      description: 'Open Day Book for the selected period',
      onOpen: () => openTab('daybook', 'Day Book', { fromDate, toDate })
    },
    {
      id: 'ledger_vouchers',
      label: 'Ledger Vouchers',
      description: 'Full line-by-line ledger statement',
      onOpen: () => openTab('ledgerStatement', `${selectedLedger?.name || 'Ledger'} Statement`, { ledgerId, fromDate, toDate })
    },
    {
      id: 'ledger_vouchers_gst',
      label: 'Ledger Vouchers - GST',
      description: 'Open GST Summary for tax breakup',
      onOpen: () => openTab('gstSummary', 'GST Summary', { fromDate, toDate })
    }
  ];

  const chartPoints: BucketChartPoint[] = useMemo(
    () =>
      (result?.buckets || []).map((b) => ({
        bucketKey: b.bucketKey,
        bucketLabel: b.bucketLabel,
        fromDate: b.fromDate,
        toDate: b.toDate,
        debitPaise: b.debitPaise,
        creditPaise: b.creditPaise
      })),
    [result]
  );

  return (
    <div className="p-4 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-lg font-bold text-fg">Ledger Monthly Summary</h1>
            <p className="text-xs text-fg-muted">Period-wise opening, debit, credit & closing summary with clickable drill-down.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ChangeViewControl
            granularity={viewState.granularity}
            voucherType={viewState.voucherType}
            onChangeGranularity={(g) => updateView({ granularity: g })}
            onChangeVoucherType={(vt) => updateView({ voucherType: vt })}
            relatedReports={relatedReports}
          />
          <button
            type="button"
            disabled={!result || result.buckets.length === 0}
            onClick={() => { if (result) void downloadPeriodBucketXlsx(buildLedgerBucketsExcelSpec(result), activeCompany?.name); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-surface border border-line rounded-xl p-3 text-xs">
        <div>
          <label className="block text-fg-secondary font-medium mb-1">Ledger</label>
          <select
            aria-label="Select ledger"
            value={ledgerId}
            onChange={(e) => setLedgerId(e.target.value)}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg"
          >
            {ledgers.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">From Date</label>
          <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg" />
        </div>
        <div>
          <label className="block text-fg-secondary font-medium mb-1">To Date</label>
          <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg" />
        </div>
      </div>

      {error && <div role="alert" className="p-3 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-medium">{error}</div>}

      {loading ? (
        <div className="p-10 text-center text-sm text-fg-muted">Loading period summary…</div>
      ) : !result || result.buckets.length === 0 ? (
        <div className="p-10 text-center text-sm text-fg-muted rounded-xl border border-line bg-surface">
          No period buckets found for this ledger and date range.
        </div>
      ) : (
        <>
          <PeriodBucketBarChart
            title={`${result.ledgerName || selectedLedger?.name || 'Ledger'} — ${viewState.granularity.replace('_', ' ')}`}
            points={chartPoints}
            onSelectBucket={openBucketVouchers}
          />

          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[640px] text-xs border-collapse">
              <thead className="bg-app border-b border-line text-fg-secondary">
                <tr>
                  <th className="p-2.5 text-left">Period</th>
                  <th className="p-2.5 text-right">Opening</th>
                  <th className="p-2.5 text-right">Debit</th>
                  <th className="p-2.5 text-right">Credit</th>
                  <th className="p-2.5 text-right">Closing</th>
                </tr>
              </thead>
              <tbody>
                {result.buckets.map((b) => (
                  <tr
                    key={b.bucketKey}
                    tabIndex={0}
                    onClick={() => openBucketVouchers(b)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        openBucketVouchers(b);
                      }
                    }}
                    className="border-b border-line/60 hover:bg-app/60 focus:bg-accent-soft/50 focus:outline-none cursor-pointer"
                  >
                    <td className="p-2.5 font-medium text-fg">{b.bucketLabel}</td>
                    <td className="p-2.5 text-right font-mono text-fg-secondary">
                      {formatPaise(Math.abs(b.openingPaise))} {b.openingSide}
                    </td>
                    <td className="p-2.5 text-right font-mono text-fg">{formatPaise(b.debitPaise)}</td>
                    <td className="p-2.5 text-right font-mono text-fg">{formatPaise(b.creditPaise)}</td>
                    <td className="p-2.5 text-right font-mono font-semibold text-fg">
                      {formatPaise(Math.abs(b.closingPaise))} {b.closingSide}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-app border-t-2 border-line font-bold text-fg">
                <tr>
                  <td className="p-2.5">Grand Total</td>
                  <td className="p-2.5 text-right font-mono">
                    {formatPaise(Math.abs(result.openingPaise))} {result.openingPaise >= 0 ? 'Dr' : 'Cr'}
                  </td>
                  <td className="p-2.5 text-right font-mono">{formatPaise(result.totalDebitPaise)}</td>
                  <td className="p-2.5 text-right font-mono">{formatPaise(result.totalCreditPaise)}</td>
                  <td className="p-2.5 text-right font-mono">
                    {formatPaise(Math.abs(result.closingPaise))} {result.closingPaise >= 0 ? 'Dr' : 'Cr'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
