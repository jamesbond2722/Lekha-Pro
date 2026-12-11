/**
 * LekhaPro: Phase 8C — Reusable Period Buckets Panel (Change View + SVG Chart + Excel)
 * Supports:
 *  - `stock`: Stock Item Period Summary (opening/inward/outward/closing qty & value)
 *  - `voucher_type`: Sales Register & Purchase Register Period Summary
 *  - `ledger`: CGST / SGST / IGST & any Ledger Period Summary
 * Rule: Strictly <= 300 lines. Semantic theme tokens only.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { executeReportQuery } from '../../services/reportService';
import { formatPaise, formatQty } from '../../utils/formatters';
import { ChangeViewControl, type RelatedReportLink } from './ChangeViewControl';
import { useReportChangeView } from './useReportChangeView';
import { PeriodBucketBarChart, type BucketChartPoint } from './PeriodBucketBarChart';
import {
  buildLedgerBucketsExcelSpec,
  buildRegisterBucketsExcelSpec,
  buildStockBucketsExcelSpec,
  downloadPeriodBucketXlsx
} from '../../shared/periodBucketExportBuilder';

interface PeriodBucketsPanelProps {
  reportKey: string;
  targetKind: 'stock' | 'voucher_type' | 'ledger';
  title: string;
  companyName?: string;
  ledgerId?: string;
  itemId?: string;
  voucherType?: string;
  fromDate: string;
  toDate: string;
  relatedReports?: RelatedReportLink[];
  onDrillDown: (pt: { fromDate: string; toDate: string; bucketLabel: string }) => void;
}

export const PeriodBucketsPanel: React.FC<PeriodBucketsPanelProps> = ({
  reportKey,
  targetKind,
  title,
  companyName,
  ledgerId,
  itemId,
  voucherType,
  fromDate,
  toDate,
  relatedReports = [],
  onDrillDown
}) => {
  const { state: viewState, loaded: prefsLoaded, update: updateView } = useReportChangeView(reportKey, {
    granularity: 'monthly',
    voucherType: voucherType || ''
  });
  const [raw, setRaw] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!prefsLoaded) return;
    if (targetKind === 'ledger' && !ledgerId) return;
    if (targetKind === 'stock' && !itemId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await executeReportQuery('period_buckets', {
        targetKind,
        ledgerId,
        itemId,
        voucherType: targetKind === 'voucher_type' ? (voucherType || viewState.voucherType || 'Sales') : (viewState.voucherType || undefined),
        granularity: viewState.granularity,
        fromDate,
        toDate
      } as any);
      setRaw((res as any)?.metadata?.raw ?? (res as any)?.raw ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRaw(null);
    } finally {
      setLoading(false);
    }
  }, [prefsLoaded, targetKind, ledgerId, itemId, voucherType, viewState.granularity, viewState.voucherType, fromDate, toDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const chartPoints: BucketChartPoint[] = useMemo(() => {
    const buckets = raw?.buckets || [];
    if (targetKind === 'stock') {
      return buckets.map((b: any) => ({
        bucketKey: b.bucketKey, bucketLabel: b.bucketLabel, fromDate: b.fromDate, toDate: b.toDate,
        debitPaise: b.inwardValuePaise || 0, creditPaise: b.outwardValuePaise || 0
      }));
    }
    if (targetKind === 'voucher_type') {
      return buckets.map((b: any) => ({
        bucketKey: b.bucketKey, bucketLabel: b.bucketLabel, fromDate: b.fromDate, toDate: b.toDate,
        debitPaise: b.totalAmountPaise || 0, creditPaise: 0
      }));
    }
    return buckets.map((b: any) => ({
      bucketKey: b.bucketKey, bucketLabel: b.bucketLabel, fromDate: b.fromDate, toDate: b.toDate,
      debitPaise: b.debitPaise || 0, creditPaise: b.creditPaise || 0
    }));
  }, [raw, targetKind]);

  const handleExportExcel = async () => {
    if (!raw) return;
    const spec =
      targetKind === 'stock'
        ? buildStockBucketsExcelSpec(raw)
        : targetKind === 'voucher_type'
          ? buildRegisterBucketsExcelSpec(raw)
          : buildLedgerBucketsExcelSpec(raw);
    await downloadPeriodBucketXlsx(spec, companyName);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-fg">{title}</div>
        <div className="flex flex-wrap items-center gap-2">
          <ChangeViewControl
            granularity={viewState.granularity}
            voucherType={viewState.voucherType}
            showVoucherTypeFilter={targetKind === 'ledger'}
            onChangeGranularity={(g) => updateView({ granularity: g })}
            onChangeVoucherType={(vt) => updateView({ voucherType: vt })}
            relatedReports={relatedReports}
          />
          <button
            type="button"
            disabled={!raw || !(raw.buckets || []).length}
            onClick={() => void handleExportExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface border border-line text-xs font-semibold text-fg hover:bg-app"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && <div role="alert" className="p-2.5 rounded-lg bg-danger/10 border border-danger/40 text-danger text-xs font-medium">{error}</div>}

      {loading ? (
        <div className="p-6 text-center text-xs text-fg-muted">Loading period summary…</div>
      ) : !raw || !(raw.buckets || []).length ? (
        <div className="p-6 text-center text-xs text-fg-muted rounded-xl border border-line bg-surface">
          No period data available for this selection.
        </div>
      ) : (
        <>
          <PeriodBucketBarChart
            title={`${title} (${viewState.granularity.replace('_', ' ')})`}
            points={chartPoints}
            debitLabel={targetKind === 'stock' ? 'Inward' : targetKind === 'voucher_type' ? (voucherType || 'Total') : 'Debit (Dr)'}
            creditLabel={targetKind === 'stock' ? 'Outward' : targetKind === 'voucher_type' ? '—' : 'Credit (Cr)'}
            onSelectBucket={onDrillDown}
          />

          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full min-w-[580px] text-xs border-collapse">
              <thead className="bg-app border-b border-line text-fg-secondary">
                {targetKind === 'stock' ? (
                  <tr>
                    <th className="p-2 text-left">Period</th>
                    <th className="p-2 text-right">Opening Qty / Val</th>
                    <th className="p-2 text-right">Inward Qty / Val</th>
                    <th className="p-2 text-right">Outward Qty / Val</th>
                    <th className="p-2 text-right">Closing Qty / Val</th>
                  </tr>
                ) : targetKind === 'voucher_type' ? (
                  <tr>
                    <th className="p-2 text-left">Period</th>
                    <th className="p-2 text-right">Vouchers</th>
                    <th className="p-2 text-right">Amount</th>
                    <th className="p-2 text-right">Cumulative</th>
                  </tr>
                ) : (
                  <tr>
                    <th className="p-2 text-left">Period</th>
                    <th className="p-2 text-right">Opening</th>
                    <th className="p-2 text-right">Debit</th>
                    <th className="p-2 text-right">Credit</th>
                    <th className="p-2 text-right">Closing</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {raw.buckets.map((b: any) => (
                  <tr
                    key={b.bucketKey}
                    tabIndex={0}
                    onClick={() => onDrillDown(b)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onDrillDown(b); } }}
                    className="border-b border-line/60 hover:bg-app/60 focus:bg-accent-soft/50 focus:outline-none cursor-pointer"
                  >
                    <td className="p-2 font-medium text-fg">{b.bucketLabel}</td>
                    {targetKind === 'stock' ? (
                      <>
                        <td className="p-2 text-right font-mono">{formatQty(b.openingQtyMilli)} · {formatPaise(b.openingValuePaise)}</td>
                        <td className="p-2 text-right font-mono">{formatQty(b.inwardQtyMilli)} · {formatPaise(b.inwardValuePaise)}</td>
                        <td className="p-2 text-right font-mono">{formatQty(b.outwardQtyMilli)} · {formatPaise(b.outwardValuePaise)}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatQty(b.closingQtyMilli)} · {formatPaise(b.closingValuePaise)}</td>
                      </>
                    ) : targetKind === 'voucher_type' ? (
                      <>
                        <td className="p-2 text-right font-mono">{b.voucherCount}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatPaise(b.totalAmountPaise)}</td>
                        <td className="p-2 text-right font-mono text-fg-secondary">{formatPaise(b.cumulativePaise)}</td>
                      </>
                    ) : (
                      <>
                        <td className="p-2 text-right font-mono text-fg-secondary">{formatPaise(Math.abs(b.openingPaise))} {b.openingSide}</td>
                        <td className="p-2 text-right font-mono">{formatPaise(b.debitPaise)}</td>
                        <td className="p-2 text-right font-mono">{formatPaise(b.creditPaise)}</td>
                        <td className="p-2 text-right font-mono font-semibold">{formatPaise(Math.abs(b.closingPaise))} {b.closingSide}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-app border-t-2 border-line font-bold text-fg">
                {targetKind === 'stock' ? (
                  <tr>
                    <td className="p-2">Grand Total</td>
                    <td className="p-2 text-right font-mono">{formatQty(raw.openingQtyMilli)} · {formatPaise(raw.openingValuePaise)}</td>
                    <td className="p-2 text-right font-mono">{formatQty(raw.totalInwardQtyMilli)} · {formatPaise(raw.totalInwardValuePaise)}</td>
                    <td className="p-2 text-right font-mono">{formatQty(raw.totalOutwardQtyMilli)} · {formatPaise(raw.totalOutwardValuePaise)}</td>
                    <td className="p-2 text-right font-mono">{formatQty(raw.closingQtyMilli)} · {formatPaise(raw.closingValuePaise)}</td>
                  </tr>
                ) : targetKind === 'voucher_type' ? (
                  <tr>
                    <td className="p-2">Grand Total</td>
                    <td className="p-2 text-right font-mono">{raw.totalVoucherCount}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(raw.totalAmountPaise)}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(raw.totalAmountPaise)}</td>
                  </tr>
                ) : (
                  <tr>
                    <td className="p-2">Grand Total</td>
                    <td className="p-2 text-right font-mono">{formatPaise(Math.abs(raw.openingPaise))} {raw.openingPaise >= 0 ? 'Dr' : 'Cr'}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(raw.totalDebitPaise)}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(raw.totalCreditPaise)}</td>
                    <td className="p-2 text-right font-mono">{formatPaise(Math.abs(raw.closingPaise))} {raw.closingPaise >= 0 ? 'Dr' : 'Cr'}</td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
