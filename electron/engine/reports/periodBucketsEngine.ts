/**
 * LekhaPro: Phase 8A — Period Buckets Calculation Engine (Ledgers & Voucher Totals)
 * Computes Daily, Weekly, Fortnightly, Monthly, Quarterly, Half-Yearly, and Yearly
 * buckets in integer paise, rolling opening/closing forward and excluding cancelled/optional.
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import {
  assignDateToBucketKey,
  buildPeriodBuckets,
  type PeriodGranularity,
  type WeekStartDay
} from './periodBucketDates';
import { generateStockItemPeriodBuckets } from './stockPeriodBucketsEngine';

export { generateStockItemPeriodBuckets, type StockPeriodBucketRow, type StockPeriodBucketsResult } from './stockPeriodBucketsEngine';

export interface LedgerPeriodBucketRow {
  bucketKey: string;
  bucketLabel: string;
  fromDate: string;
  toDate: string;
  openingPaise: number;
  openingSide: 'Dr' | 'Cr';
  debitPaise: number;
  creditPaise: number;
  closingPaise: number;
  closingSide: 'Dr' | 'Cr';
}

export interface LedgerPeriodBucketsResult {
  ledgerId: string;
  ledgerName: string;
  granularity: PeriodGranularity;
  weekStart: WeekStartDay;
  fromDate: string;
  toDate: string;
  openingPaise: number;
  totalDebitPaise: number;
  totalCreditPaise: number;
  closingPaise: number;
  buckets: LedgerPeriodBucketRow[];
}

export interface VoucherTotalPeriodBucketRow {
  bucketKey: string;
  bucketLabel: string;
  fromDate: string;
  toDate: string;
  voucherCount: number;
  totalAmountPaise: number;
  cumulativePaise: number;
}

export interface VoucherTotalPeriodBucketsResult {
  voucherType: string;
  granularity: PeriodGranularity;
  weekStart: WeekStartDay;
  fromDate: string;
  toDate: string;
  totalVoucherCount: number;
  totalAmountPaise: number;
  buckets: VoucherTotalPeriodBucketRow[];
}

export function resolveSettingsPeriodContext(
  db: SqliteDatabase,
  overrides?: { fromDate?: string; toDate?: string; weekStart?: WeekStartDay }
): { fromDate: string; toDate: string; weekStart: WeekStartDay } {
  let settings: Record<string, any> | undefined;
  try {
    settings = db.prepare('SELECT * FROM settings WHERE id = ?').get('current') as Record<string, any> | undefined;
  } catch {
    settings = undefined;
  }
  const fromDate = overrides?.fromDate || settings?.financial_year_start || `${new Date().getUTCFullYear()}-04-01`;
  const toDate = overrides?.toDate || settings?.financial_year_end || `${new Date().getUTCFullYear() + 1}-03-31`;
  const rawWs = String(overrides?.weekStart || settings?.week_start || 'monday').toLowerCase();
  const weekStart: WeekStartDay = rawWs === 'sunday' ? 'sunday' : 'monday';
  return { fromDate, toDate, weekStart };
}

const sideOf = (signedPaise: number): 'Dr' | 'Cr' => (signedPaise >= 0 ? 'Dr' : 'Cr');

export function generateLedgerPeriodBuckets(
  db: SqliteDatabase,
  params: {
    ledgerId?: string;
    ledgerName?: string;
    fromDate?: string;
    toDate?: string;
    granularity?: PeriodGranularity;
    weekStart?: WeekStartDay;
    voucherType?: string;
  }
): LedgerPeriodBucketsResult {
  const granularity: PeriodGranularity = params.granularity || 'monthly';
  const ctx = resolveSettingsPeriodContext(db, params);

  const ledgerRow: any = params.ledgerId
    ? db.prepare('SELECT id, name, opening_balance_paise, opening_balance_type FROM ledgers WHERE id = ?').get(params.ledgerId)
    : params.ledgerName
      ? db.prepare('SELECT id, name, opening_balance_paise, opening_balance_type FROM ledgers WHERE LOWER(name) = LOWER(?) LIMIT 1').get(params.ledgerName)
      : null;

  if (!ledgerRow) {
    return {
      ledgerId: params.ledgerId || '',
      ledgerName: params.ledgerName || '',
      granularity,
      weekStart: ctx.weekStart,
      fromDate: ctx.fromDate,
      toDate: ctx.toDate,
      openingPaise: 0,
      totalDebitPaise: 0,
      totalCreditPaise: 0,
      closingPaise: 0,
      buckets: []
    };
  }

  const rawOp = Math.round(ledgerRow.opening_balance_paise || 0);
  let openingPaise = ledgerRow.opening_balance_type === 'Cr' ? -rawOp : rawOp;
  const vchTypeFilter = params.voucherType && params.voucherType !== 'ALL' ? params.voucherType : null;

  const priorSql = `
    SELECT ve.type, SUM(ve.amount_paise) AS total
    FROM voucher_entries ve JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ? AND v.date < ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
    ${vchTypeFilter ? 'AND v.voucher_type = ?' : ''}
    GROUP BY ve.type
  `;
  const priorRows = (vchTypeFilter
    ? db.prepare(priorSql).all(ledgerRow.id, ctx.fromDate, vchTypeFilter)
    : db.prepare(priorSql).all(ledgerRow.id, ctx.fromDate)) as Array<{ type: string; total: number }>;

  for (const p of priorRows) {
    const t = Math.round(p.total || 0);
    openingPaise += p.type === 'Dr' ? t : -t;
  }

  const periodSql = `
    SELECT v.date, ve.type, SUM(ve.amount_paise) AS total
    FROM voucher_entries ve JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ? AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
    ${vchTypeFilter ? 'AND v.voucher_type = ?' : ''}
    GROUP BY v.date, ve.type
    ORDER BY v.date ASC
  `;
  const dayRows = (vchTypeFilter
    ? db.prepare(periodSql).all(ledgerRow.id, ctx.fromDate, ctx.toDate, vchTypeFilter)
    : db.prepare(periodSql).all(ledgerRow.id, ctx.fromDate, ctx.toDate)) as Array<{ date: string; type: string; total: number }>;

  const sumsByKey = new Map<string, { dr: number; cr: number }>();
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  for (const r of dayRows) {
    const key = assignDateToBucketKey(String(r.date), granularity, ctx.weekStart);
    const cur = sumsByKey.get(key) || { dr: 0, cr: 0 };
    const amt = Math.round(r.total || 0);
    if (r.type === 'Dr') {
      cur.dr += amt;
      totalDebitPaise += amt;
    } else {
      cur.cr += amt;
      totalCreditPaise += amt;
    }
    sumsByKey.set(key, cur);
  }

  const defs = buildPeriodBuckets(ctx.fromDate, ctx.toDate, granularity, ctx.weekStart);
  let running = openingPaise;
  const buckets: LedgerPeriodBucketRow[] = defs.map((d) => {
    const bOpen = running;
    const m = sumsByKey.get(d.bucketKey) || { dr: 0, cr: 0 };
    running = bOpen + m.dr - m.cr;
    return {
      bucketKey: d.bucketKey,
      bucketLabel: d.bucketLabel,
      fromDate: d.fromDate,
      toDate: d.toDate,
      openingPaise: bOpen,
      openingSide: sideOf(bOpen),
      debitPaise: m.dr,
      creditPaise: m.cr,
      closingPaise: running,
      closingSide: sideOf(running)
    };
  });

  return {
    ledgerId: ledgerRow.id,
    ledgerName: ledgerRow.name,
    granularity,
    weekStart: ctx.weekStart,
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    openingPaise,
    totalDebitPaise,
    totalCreditPaise,
    closingPaise: running,
    buckets
  };
}

export function generateVoucherTypePeriodBuckets(
  db: SqliteDatabase,
  params: {
    voucherType: string;
    fromDate?: string;
    toDate?: string;
    granularity?: PeriodGranularity;
    weekStart?: WeekStartDay;
  }
): VoucherTotalPeriodBucketsResult {
  const granularity: PeriodGranularity = params.granularity || 'monthly';
  const ctx = resolveSettingsPeriodContext(db, params);

  const rows = db
    .prepare(
      `SELECT date, COUNT(*) AS cnt, SUM(total_amount_paise) AS total
       FROM vouchers
       WHERE voucher_type = ? AND date >= ? AND date <= ?
         AND is_cancelled = 0 AND COALESCE(is_optional, 0) = 0
       GROUP BY date
       ORDER BY date ASC`
    )
    .all(params.voucherType, ctx.fromDate, ctx.toDate) as Array<{ date: string; cnt: number; total: number }>;

  const byKey = new Map<string, { cnt: number; total: number }>();
  let totalVoucherCount = 0;
  let totalAmountPaise = 0;

  for (const r of rows) {
    const key = assignDateToBucketKey(String(r.date), granularity, ctx.weekStart);
    const cur = byKey.get(key) || { cnt: 0, total: 0 };
    const c = Number(r.cnt || 0);
    const t = Math.round(r.total || 0);
    cur.cnt += c;
    cur.total += t;
    totalVoucherCount += c;
    totalAmountPaise += t;
    byKey.set(key, cur);
  }

  const defs = buildPeriodBuckets(ctx.fromDate, ctx.toDate, granularity, ctx.weekStart);
  let cum = 0;
  const buckets: VoucherTotalPeriodBucketRow[] = defs.map((d) => {
    const m = byKey.get(d.bucketKey) || { cnt: 0, total: 0 };
    cum += m.total;
    return {
      bucketKey: d.bucketKey,
      bucketLabel: d.bucketLabel,
      fromDate: d.fromDate,
      toDate: d.toDate,
      voucherCount: m.cnt,
      totalAmountPaise: m.total,
      cumulativePaise: cum
    };
  });

  return {
    voucherType: params.voucherType,
    granularity,
    weekStart: ctx.weekStart,
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    totalVoucherCount,
    totalAmountPaise,
    buckets
  };
}

export function executePeriodBucketsReport(db: SqliteDatabase, params: Record<string, any>): { raw: any; rows: any[] } {
  const targetKind = String(params.targetKind || (params.itemId ? 'stock' : params.ledgerId || params.ledgerName ? 'ledger' : 'voucher_type'));
  if (targetKind === 'stock') {
    const res = generateStockItemPeriodBuckets(db, { itemId: String(params.itemId || ''), ...params });
    return { raw: res, rows: res.buckets.map((b) => ({ id: b.bucketKey, ...b, _drilldownParams: { itemId: res.itemId, fromDate: b.fromDate, toDate: b.toDate } })) };
  }
  if (targetKind === 'voucher_type') {
    const res = generateVoucherTypePeriodBuckets(db, { voucherType: String(params.voucherType || 'Sales'), ...params });
    return { raw: res, rows: res.buckets.map((b) => ({ id: b.bucketKey, ...b, _drilldownParams: { voucherType: res.voucherType, fromDate: b.fromDate, toDate: b.toDate } })) };
  }
  const res = generateLedgerPeriodBuckets(db, params);
  return { raw: res, rows: res.buckets.map((b) => ({ id: b.bucketKey, ...b, _drilldownParams: { ledgerId: res.ledgerId, fromDate: b.fromDate, toDate: b.toDate } })) };
}
