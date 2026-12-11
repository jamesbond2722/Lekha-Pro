import type { MonthlyChartDatum } from '../components/common/charts/MonthlyChart';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function monthBucketOf(isoDate?: string): { key: string; label: string } | null {
  if (!isoDate || isoDate.length < 7) return null;
  const key = isoDate.slice(0, 7);
  const parts = key.split('-');
  const yr = parts[0];
  const mIdx = Number(parts[1]) - 1;
  if (!yr || mIdx < 0 || mIdx > 11) return null;
  return { key, label: `${SHORT_MONTHS[mIdx]} ${yr.slice(2)}` };
}

export interface VoucherChartLike {
  date?: string;
  voucherType?: string;
  isCancelled?: boolean;
  totalAmountPaise?: number;
  taxableAmountPaise?: number;
  gstAmountPaise?: number;
}

/** Builds monthly Sales (Dr/bar 1) vs Purchases (Cr/bar 2) trend for Dashboard & Registers. */
export function buildSalesVsPurchasesMonthlyChart(vouchers: VoucherChartLike[]): MonthlyChartDatum[] {
  const map = new Map<string, MonthlyChartDatum>();
  for (const v of vouchers) {
    if (v.isCancelled) continue;
    const type = (v.voucherType || '').toLowerCase();
    const isSale = type === 'sales';
    const isPurchase = type === 'purchase';
    if (!isSale && !isPurchase) continue;
    const bucket = monthBucketOf(v.date);
    if (!bucket) continue;
    let row = map.get(bucket.key);
    if (!row) {
      row = { monthKey: bucket.key, monthLabel: bucket.label, debitPaise: 0, creditPaise: 0 };
      map.set(bucket.key, row);
    }
    const amt = Math.abs(Math.round(v.totalAmountPaise || 0));
    if (isSale) row.debitPaise += amt;
    else row.creditPaise += amt;
  }
  return [...map.values()].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

/** Builds monthly Output GST Liability (bar 1) vs Input ITC (bar 2) trend for GST Hub. */
export function buildGstLiabilityVsItcMonthlyChart(
  rows: Array<{ period: string; outputTaxPaise: number; inputItcPaise: number }>
): MonthlyChartDatum[] {
  return [...rows]
    .sort((a, b) => a.period.localeCompare(b.period))
    .map((r) => {
      const b = monthBucketOf(`${r.period}-01`);
      return {
        monthKey: r.period,
        monthLabel: b ? b.label : r.period,
        debitPaise: Math.max(0, Math.round(r.outputTaxPaise || 0)),
        creditPaise: Math.max(0, Math.round(r.inputItcPaise || 0))
      };
    });
}

/** Builds ageing bucket chart (Receivables vs Payables across 0-30, 31-60, 61-90, 90+ days). */
export function buildOutstandingAgeingChart(
  bills: Array<{ overdueDays: number; pendingPaise: number; side: 'receivable' | 'payable' }>
): MonthlyChartDatum[] {
  const buckets: MonthlyChartDatum[] = [
    { monthKey: '0-30', monthLabel: '0–30d', debitPaise: 0, creditPaise: 0 },
    { monthKey: '31-60', monthLabel: '31–60d', debitPaise: 0, creditPaise: 0 },
    { monthKey: '61-90', monthLabel: '61–90d', debitPaise: 0, creditPaise: 0 },
    { monthKey: '90+', monthLabel: '90+d', debitPaise: 0, creditPaise: 0 }
  ];
  for (const b of bills) {
    const days = Math.max(0, b.overdueDays || 0);
    const idx = days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3;
    const amt = Math.abs(Math.round(b.pendingPaise || 0));
    if (b.side === 'receivable') buckets[idx].debitPaise += amt;
    else buckets[idx].creditPaise += amt;
  }
  return buckets;
}
