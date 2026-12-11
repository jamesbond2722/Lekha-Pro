/**
 * LekhaPro: Phase P18 — Time-Bucket Aggregator (Ctrl+H)
 * Groups monthly ledger rows into Monthly, Quarterly, Half-Yearly, or Yearly views
 * and keeps MonthlyChart synchronized with the selected periodicity.
 */

import type { LedgerMonthlyRow } from '../../electron/engine/reports/ledgerStatementEngine';

export type TimeBucketPeriodicity =
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly';

export const TIME_BUCKET_LABELS: Record<TimeBucketPeriodicity, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  half_yearly: 'Half-Yearly',
  yearly: 'Yearly'
};

function fiscalQuarterOf(monthNum: number): { idx: number; label: string } {
  // Indian FY: Apr-Jun = Q1, Jul-Sep = Q2, Oct-Dec = Q3, Jan-Mar = Q4
  if (monthNum >= 4 && monthNum <= 6) return { idx: 1, label: 'Q1 (Apr–Jun)' };
  if (monthNum >= 7 && monthNum <= 9) return { idx: 2, label: 'Q2 (Jul–Sep)' };
  if (monthNum >= 10 && monthNum <= 12) return { idx: 3, label: 'Q3 (Oct–Dec)' };
  return { idx: 4, label: 'Q4 (Jan–Mar)' };
}

function fiscalHalfOf(monthNum: number): { idx: number; label: string } {
  if (monthNum >= 4 && monthNum <= 9) return { idx: 1, label: 'H1 (Apr–Sep)' };
  return { idx: 2, label: 'H2 (Oct–Mar)' };
}

export function aggregateMonthlyRowsByPeriodicity(
  monthly: LedgerMonthlyRow[],
  periodicity: TimeBucketPeriodicity
): LedgerMonthlyRow[] {
  if (periodicity === 'monthly' || monthly.length === 0) return monthly;

  const buckets = new Map<string, LedgerMonthlyRow>();

  for (const row of monthly) {
    const parts = (row.monthKey || '').split('-');
    const year = Number(parts[0]) || 2026;
    const month = Number(parts[1]) || 4;
    const fyStartYear = month >= 4 ? year : year - 1;

    let key = row.monthKey;
    let label = row.monthLabel;

    if (periodicity === 'quarterly') {
      const q = fiscalQuarterOf(month);
      key = `FY${fyStartYear}-Q${q.idx}`;
      label = `${q.label} ${year}`;
    } else if (periodicity === 'half_yearly') {
      const h = fiscalHalfOf(month);
      key = `FY${fyStartYear}-H${h.idx}`;
      label = `${h.label} FY${String(fyStartYear).slice(-2)}-${String(fyStartYear + 1).slice(-2)}`;
    } else if (periodicity === 'yearly') {
      key = `FY${fyStartYear}`;
      label = `FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`;
    }

    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        ...row,
        monthKey: key,
        monthLabel: label,
        debitPaise: row.debitPaise || 0,
        creditPaise: row.creditPaise || 0,
        closingPaise: row.closingPaise
      });
    } else {
      existing.debitPaise += row.debitPaise || 0;
      existing.creditPaise += row.creditPaise || 0;
      existing.toDate = row.toDate;
      existing.closingPaise = row.closingPaise;
    }
  }

  return [...buckets.values()];
}
