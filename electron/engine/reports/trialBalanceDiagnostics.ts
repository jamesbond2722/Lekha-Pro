import type { SqliteDatabase } from '../../db/types';
import type { TrialBalanceDiagCause, TrialBalanceDiagnostics } from './types';
import type { TrialBalanceFilter } from './trialBalanceReport';

function fmtInr(paise: number): string {
  const abs = Math.abs(paise) / 100;
  return `₹${abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Computes plain-English root causes whenever Trial Balance has Debits != Credits
 * or zero movement inside the active period while vouchers exist elsewhere.
 */
export function diagnoseTrialBalanceDifference(
  db: SqliteDatabase,
  filter?: TrialBalanceFilter
): TrialBalanceDiagnostics {
  const openingRows = db
    .prepare(`
      SELECT l.name, l.opening_balance_paise, l.opening_balance_type, g.name as group_name
      FROM ledgers l
      LEFT JOIN account_groups g ON l.group_id = g.id
      WHERE l.is_active = 1
    `)
    .all() as Array<{ name: string; opening_balance_paise: number; opening_balance_type: string; group_name: string }>;

  let openingDrPaise = 0;
  let openingCrPaise = 0;
  let stockLedgerOpeningPaise = 0;
  let suspenseLedgerCount = 0;

  for (const r of openingRows) {
    const amt = r.opening_balance_paise || 0;
    if (r.opening_balance_type === 'Dr') openingDrPaise += amt;
    else openingCrPaise += amt;
    if (/opening stock|stock[- ]in[- ]hand/i.test(r.name) || /stock[- ]in[- ]hand/i.test(r.group_name || '')) {
      stockLedgerOpeningPaise += r.opening_balance_type === 'Dr' ? amt : -amt;
    }
    if ((r.group_name || '').toLowerCase() === 'suspense a/c') {
      suspenseLedgerCount += 1;
    }
  }

  const stockItemsRow = db
    .prepare('SELECT COALESCE(SUM(opening_value_paise), 0) as total FROM stock_items WHERE is_active = 1')
    .get() as { total: number };
  const stockItemsOpeningPaise = stockItemsRow?.total || 0;

  const suspenseBalRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN l.opening_balance_type = 'Dr' THEN l.opening_balance_paise ELSE -l.opening_balance_paise END), 0)
        + COALESCE((
          SELECT SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE -ve.amount_paise END)
          FROM voucher_entries ve
          JOIN vouchers v ON v.id = ve.voucher_id
          JOIN ledgers ls ON ls.id = ve.ledger_id
          JOIN account_groups gs ON gs.id = ls.group_id
          WHERE ls.is_active = 1 AND LOWER(gs.name) = 'suspense a/c'
            AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
        ), 0) as op_net
      FROM ledgers l
      INNER JOIN account_groups g ON l.group_id = g.id
      WHERE l.is_active = 1 AND LOWER(g.name) = 'suspense a/c'
    `)
    .get() as { op_net: number };
  const suspenseClosingPaise = Math.abs(suspenseBalRow?.op_net || 0);

  const unbalancedVouchers = db
    .prepare(`
      SELECT v.voucher_type as voucherType, v.voucher_number as voucherNumber, v.date as date,
        SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as drPaise,
        SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as crPaise
      FROM vouchers v
      LEFT JOIN voucher_entries ve ON ve.voucher_id = v.id
      WHERE v.is_cancelled = 0 AND v.is_optional = 0
      GROUP BY v.id
      HAVING drPaise != crPaise
      ORDER BY v.date ASC
      LIMIT 10
    `)
    .all() as TrialBalanceDiagnostics['unbalancedVouchers'];

  const totalRangeRow = db
    .prepare('SELECT COUNT(*) as cnt, MIN(date) as minDate, MAX(date) as maxDate FROM vouchers WHERE is_cancelled = 0')
    .get() as { cnt: number; minDate: string | null; maxDate: string | null };

  const inConds = ['is_cancelled = 0'];
  const inParams: unknown[] = [];
  if (filter?.fromDate) {
    inConds.push('date >= ?');
    inParams.push(filter.fromDate);
  }
  if (filter?.toDate) {
    inConds.push('date <= ?');
    inParams.push(filter.toDate);
  }
  const inPeriodRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM vouchers WHERE ${inConds.join(' AND ')}`)
    .get(...inParams) as { cnt: number };

  const voucherDateSummary = {
    totalVouchers: totalRangeRow?.cnt || 0,
    inPeriodVouchers: inPeriodRow?.cnt || 0,
    minDate: totalRangeRow?.minDate || null,
    maxDate: totalRangeRow?.maxDate || null
  };

  const causes: TrialBalanceDiagCause[] = [];
  const openingDiffPaise = openingDrPaise - openingCrPaise;

  if (voucherDateSummary.totalVouchers > 0 && voucherDateSummary.inPeriodVouchers === 0) {
    causes.push({
      title: 'Reporting period does not cover your imported vouchers',
      detail: `Your books have ${voucherDateSummary.totalVouchers} voucher(s) between ${voucherDateSummary.minDate} and ${voucherDateSummary.maxDate}, outside the selected period.`,
      severity: 'info'
    });
  } else if (voucherDateSummary.inPeriodVouchers > 0) {
    const distinctMonths = db
      .prepare(`SELECT COUNT(DISTINCT substr(date, 1, 7)) AS cnt FROM vouchers WHERE ${inConds.join(' AND ')}`)
      .get(...inParams) as { cnt: number };
    if ((distinctMonths?.cnt || 0) > 0 && distinctMonths.cnt <= 3) {
      causes.push({
        title: `Partial-Year Data: Vouchers exist in only ${distinctMonths.cnt} month(s)`,
        detail: `Vouchers in this period span ${distinctMonths.cnt} calendar month(s) (${voucherDateSummary.minDate} to ${voucherDateSummary.maxDate}). Check if other months of the FY need to be synced from Tally.`,
        severity: 'warning'
      });
    }
  }

  if (openingDiffPaise !== 0) {
    const heavier = openingDiffPaise > 0 ? 'Debit' : 'Credit';
    causes.push({
      title: `Opening Balances do not match (${heavier} exceeds by ${fmtInr(openingDiffPaise)})`,
      detail: `Opening Dr is ${fmtInr(openingDrPaise)} vs Opening Cr ${fmtInr(openingCrPaise)}. Common Tally causes: an opening balance on Profit & Loss A/c, missing opening Stock-in-Hand ledger, or partial ledger export.`,
      amountPaise: Math.abs(openingDiffPaise),
      severity: 'error'
    });
  }

  if (stockItemsOpeningPaise > 0 && stockLedgerOpeningPaise === 0) {
    causes.push({
      title: `Opening Stock Value (${fmtInr(stockItemsOpeningPaise)}) is only on Stock Items`,
      detail: `Stock Items carry ${fmtInr(stockItemsOpeningPaise)} opening value while Stock-in-Hand / Opening Stock ledger opening is ₹0.00.`,
      amountPaise: stockItemsOpeningPaise,
      severity: 'warning'
    });
  }

  if (unbalancedVouchers.length > 0) {
    causes.push({
      title: `${unbalancedVouchers.length}+ posted voucher(s) have uneven Debit and Credit lines`,
      detail: `Example: ${unbalancedVouchers[0].voucherType} #${unbalancedVouchers[0].voucherNumber} (${unbalancedVouchers[0].date}) has Dr ${fmtInr(unbalancedVouchers[0].drPaise)} vs Cr ${fmtInr(unbalancedVouchers[0].crPaise)}.`,
      severity: 'error'
    });
  }

  if (suspenseLedgerCount > 0) {
    causes.push({
      title: `${suspenseLedgerCount} ledger(s) remain under Suspense A/c`,
      detail: `These ledgers could not map to a parent group automatically and should be grouped cleanly.`,
      amountPaise: suspenseClosingPaise,
      severity: 'warning'
    });
  }

  return {
    openingDrPaise,
    openingCrPaise,
    openingDiffPaise,
    stockItemsOpeningPaise,
    stockLedgerOpeningPaise,
    suspenseLedgerCount,
    suspenseClosingPaise,
    unbalancedVoucherCount: unbalancedVouchers.length,
    unbalancedVouchers,
    voucherDateSummary,
    causes
  };
}
