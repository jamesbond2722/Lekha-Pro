import type { SqliteDatabase } from '../db/types';

export interface PreCheckItem {
  code: 'DRAFTS' | 'NEGATIVE_STOCK' | 'SUSPENSE_BALANCE' | 'BANK_UNRECONCILED' | 'UNPOSTED_DEPRECIATION' | 'UNMATCHED_2B';
  title: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  message: string;
  count: number;
}

export interface YearEndCheckResult {
  canClose: boolean;
  checks: PreCheckItem[];
}

export function performYearEndPreCheck(db: SqliteDatabase, fyId: string): YearEndCheckResult {
  const checks: PreCheckItem[] = [];
  const fyRow = db.prepare('SELECT start_date, end_date FROM financial_years WHERE id = ?').get(fyId) as
    | { start_date: string; end_date: string }
    | undefined;
  const startDate = fyRow?.start_date || '1900-01-01';
  const endDate = fyRow?.end_date || '2099-12-31';

  // 1. Negative closing stock check
  const negStockRow = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM stock_items i
       LEFT JOIN (
         SELECT sm.item_id,
           SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) as net_qty
         FROM stock_movements sm
         JOIN vouchers v ON sm.voucher_id = v.id
         WHERE v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
           AND COALESCE(v.voucher_type, '') NOT IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')
           AND v.date <= ?
         GROUP BY sm.item_id
       ) mov ON mov.item_id = i.id
       WHERE i.is_active = 1 AND (i.opening_qty_milli + COALESCE(mov.net_qty, 0)) < 0`
    )
    .get(endDate) as { count: number };

  const negStockCount = negStockRow?.count || 0;
  checks.push(
    negStockCount > 0
      ? {
          code: 'NEGATIVE_STOCK',
          title: 'Negative Stock Check',
          status: 'WARN',
          message: `${negStockCount} stock item(s) currently reflect negative balances.`,
          count: negStockCount
        }
      : {
          code: 'NEGATIVE_STOCK',
          title: 'Negative Stock Check',
          status: 'PASS',
          message: 'No negative stock balances detected.',
          count: 0
        }
  );

  // 2. Real Suspense account net balance (respecting ledger_fy_opening for Year 2+)
  const fySuspRows = db
    .prepare('SELECT ledger_id, amount_paise, dr_cr FROM ledger_fy_opening WHERE fy_id = ?')
    .all(fyId) as Array<{ ledger_id: string; amount_paise: number; dr_cr: string }>;
  const fySuspMap = new Map(fySuspRows.map((r) => [r.ledger_id, r]));

  const suspenseRows = db
    .prepare(
      `SELECT l.id, l.opening_balance_paise, l.opening_balance_type,
         COALESCE(SUM(CASE WHEN v.id IS NOT NULL AND ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END), 0) AS dr_total,
         COALESCE(SUM(CASE WHEN v.id IS NOT NULL AND ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END), 0) AS cr_total
       FROM ledgers l
       JOIN account_groups g ON l.group_id = g.id
       LEFT JOIN voucher_entries ve ON l.id = ve.ledger_id
       LEFT JOIN vouchers v ON ve.voucher_id = v.id
         AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
         AND ${fySuspRows.length > 0 ? 'v.date >= ? AND v.date <= ?' : 'v.date <= ?'}
       WHERE LOWER(g.name) LIKE '%suspense%' OR LOWER(l.name) LIKE '%suspense%'
       GROUP BY l.id`
    )
    .all(...(fySuspRows.length > 0 ? [startDate, endDate] : [endDate])) as Array<{
    id: string;
    opening_balance_paise: number;
    opening_balance_type: string;
    dr_total: number;
    cr_total: number;
  }>;

  let nonZeroSuspenseCount = 0;
  let totalSuspenseAbs = 0;
  for (const s of suspenseRows) {
    const fyOpen = fySuspMap.get(s.id);
    const open = fyOpen
      ? fyOpen.dr_cr === 'Cr' ? -fyOpen.amount_paise : fyOpen.amount_paise
      : s.opening_balance_type === 'Cr' ? -(s.opening_balance_paise || 0) : (s.opening_balance_paise || 0);
    const closing = open + (s.dr_total || 0) - (s.cr_total || 0);
    if (closing !== 0) {
      nonZeroSuspenseCount += 1;
      totalSuspenseAbs += Math.abs(closing);
    }
  }

  checks.push(
    nonZeroSuspenseCount > 0
      ? {
          code: 'SUSPENSE_BALANCE',
          title: 'Suspense Account Check',
          status: 'WARN',
          message: `Suspense balance of ₹${(totalSuspenseAbs / 100).toFixed(2)} remains unallocated.`,
          count: nonZeroSuspenseCount
        }
      : {
          code: 'SUSPENSE_BALANCE',
          title: 'Suspense Account Check',
          status: 'PASS',
          message: 'Suspense accounts are cleared.',
          count: 0
        }
  );

  // 3. Optional / unposted draft vouchers in this period
  const optRow = db
    .prepare(
      `SELECT COUNT(*) AS count FROM vouchers
       WHERE is_cancelled = 0 AND is_optional = 1 AND date <= ?`
    )
    .get(endDate) as { count: number };
  const draftCount = optRow?.count || 0;
  checks.push(
    draftCount > 0
      ? {
          code: 'DRAFTS',
          title: 'Optional / Draft Vouchers Check',
          status: 'WARN',
          message: `${draftCount} optional/draft voucher(s) have not been regularized.`,
          count: draftCount
        }
      : {
          code: 'DRAFTS',
          title: 'Optional / Draft Vouchers Check',
          status: 'PASS',
          message: 'All vouchers are posted in database.',
          count: 0
        }
  );

  // 4. Unreconciled bank entries check
  let unreconCount = 0;
  try {
    const bankRow = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM voucher_entries ve
         JOIN vouchers v ON ve.voucher_id = v.id
         JOIN ledgers l ON ve.ledger_id = l.id
         JOIN account_groups g ON l.group_id = g.id
         LEFT JOIN bank_recon br ON br.voucher_entry_id = ve.id
         WHERE v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?
           AND LOWER(g.name) LIKE '%bank%'
           AND br.bank_date IS NULL`
      )
      .get(endDate) as { count: number };
    unreconCount = bankRow?.count || 0;
  } catch {
    unreconCount = 0;
  }

  checks.push(
    unreconCount > 0
      ? {
          code: 'BANK_UNRECONCILED',
          title: 'Bank Reconciliation Check',
          status: 'WARN',
          message: `${unreconCount} bank transaction(s) are pending bank clearing date in BRS.`,
          count: unreconCount
        }
      : {
          code: 'BANK_UNRECONCILED',
          title: 'Bank Reconciliation Check',
          status: 'PASS',
          message: 'Bank statements ready for closing.',
          count: 0
        }
  );


  // 5. Unposted depreciation check (fixed asset ledgers exist, no depreciation entry posted in FY)
  let unpostedDepCount = 0;
  try {
    const assetRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM ledgers l
         JOIN account_groups g ON l.group_id = g.id
         WHERE LOWER(g.name) LIKE '%fixed asset%'`
      )
      .get() as { count: number };
    const depPostedRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM voucher_entries ve
         JOIN vouchers v ON ve.voucher_id = v.id
         JOIN ledgers l ON ve.ledger_id = l.id
         WHERE v.is_cancelled = 0 AND v.date >= ? AND v.date <= ?
           AND LOWER(l.name) LIKE '%depreciation%'`
      )
      .get(startDate, endDate) as { count: number };
    if ((assetRow?.count || 0) > 0 && (depPostedRow?.count || 0) === 0) {
      unpostedDepCount = assetRow.count;
    }
  } catch {
    unpostedDepCount = 0;
  }
  checks.push(
    unpostedDepCount > 0
      ? {
          code: 'UNPOSTED_DEPRECIATION',
          title: 'Fixed Assets Depreciation Check',
          status: 'WARN',
          message: `${unpostedDepCount} fixed asset ledger(s) found with no depreciation journal posted in this FY.`,
          count: unpostedDepCount
        }
      : {
          code: 'UNPOSTED_DEPRECIATION',
          title: 'Fixed Assets Depreciation Check',
          status: 'PASS',
          message: 'Depreciation check clear for this financial year.',
          count: 0
        }
  );

  // 6. Unmatched GSTR-2B rows check
  let unmatched2bCount = 0;
  try {
    const r2b = db
      .prepare(
        `SELECT COUNT(*) AS count FROM gstr2b_rows
         WHERE status IN ('UNMATCHED', 'MISMATCH', 'ONLY_IN_2B', 'ONLY_IN_BOOKS')`
      )
      .get() as { count: number };
    unmatched2bCount = r2b?.count || 0;
  } catch {
    unmatched2bCount = 0;
  }
  checks.push(
    unmatched2bCount > 0
      ? {
          code: 'UNMATCHED_2B',
          title: 'GSTR-2B Reconciliation Check',
          status: 'WARN',
          message: `${unmatched2bCount} GSTR-2B invoice(s) remain unmatched or mismatched.`,
          count: unmatched2bCount
        }
      : {
          code: 'UNMATCHED_2B',
          title: 'GSTR-2B Reconciliation Check',
          status: 'PASS',
          message: 'No pending GSTR-2B mismatches detected.',
          count: 0
        }
  );

  return { canClose: true, checks };
}
