import type { SqliteDatabase } from '../../db/types';

export interface ExceptionStockRow {
  id: string;
  name: string;
  hsnCode: string;
  unitSymbol: string;
  closingQtyMilli: number;
}

export interface ExceptionLedgerRow {
  id: string;
  name: string;
  groupName: string;
  closingSignedPaise: number;
  expectedSide: 'Dr' | 'Cr';
}

export interface ExceptionOverdueBillRow {
  billName: string;
  ledgerId: string;
  ledgerName: string;
  dueDate: string;
  pendingPaise: number;
  overdueDays: number;
}

export interface ExceptionCancelledVoucherRow {
  id: string;
  voucherType: string;
  voucherNumber: string;
  date: string;
  totalPaise: number;
  narration: string;
}

export interface ExceptionComplianceRow {
  kind: 'MISSING_HSN' | 'INVALID_GSTIN' | 'UNMAPPED_LEDGER';
  entityId: string;
  name: string;
  detail: string;
}

export interface ExceptionReportsResult {
  negativeStock: ExceptionStockRow[];
  negativeLedgers: ExceptionLedgerRow[];
  overdueBills: ExceptionOverdueBillRow[];
  cancelledVouchers: ExceptionCancelledVoucherRow[];
  missingCompliance: ExceptionComplianceRow[];
}

export function generateExceptionReports(
  db: SqliteDatabase,
  options: { asOfDate?: string } = {}
): ExceptionReportsResult {
  const asOfDate = options.asOfDate || new Date().toISOString().slice(0, 10);

  const stockRows = db.prepare(`
    SELECT si.id, si.name, COALESCE(si.hsn_code, '') as hsnCode,
      COALESCE(u.symbol, 'PCS') as unitSymbol,
      COALESCE(si.opening_qty_milli, 0) + COALESCE(SUM(
        CASE WHEN v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?
          THEN CASE WHEN sm.direction = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END
          ELSE 0 END
      ), 0) as closingQtyMilli
    FROM stock_items si
    LEFT JOIN units u ON u.id = si.unit_id
    LEFT JOIN stock_movements sm ON sm.stock_item_id = si.id
    LEFT JOIN vouchers v ON v.id = sm.voucher_id
    WHERE si.is_active = 1
    GROUP BY si.id
    HAVING closingQtyMilli < 0
    ORDER BY closingQtyMilli ASC
  `).all(asOfDate) as ExceptionStockRow[];

  const ledgerRows = db.prepare(`
    SELECT l.id, l.name, COALESCE(ag.name, '') as groupName,
      ag.primary_nature as primaryNature,
      CASE WHEN l.opening_type = 'Dr' THEN l.opening_balance_paise ELSE -l.opening_balance_paise END
        + COALESCE(SUM(
          CASE WHEN v.is_cancelled = 0 AND v.is_optional = 0 AND v.date <= ?
            THEN CASE WHEN ve.entry_type = 'Dr' THEN ve.amount_paise ELSE -ve.amount_paise END
            ELSE 0 END
        ), 0) as closingSignedPaise
    FROM ledgers l
    LEFT JOIN account_groups ag ON ag.id = l.group_id
    LEFT JOIN voucher_entries ve ON ve.ledger_id = l.id
    LEFT JOIN vouchers v ON v.id = ve.voucher_id
    WHERE l.is_active = 1
    GROUP BY l.id
  `).all(asOfDate) as Array<{ id: string; name: string; groupName: string; primaryNature: string; closingSignedPaise: number }>;

  const negativeLedgers: ExceptionLedgerRow[] = [];
  for (const l of ledgerRows) {
    if (l.closingSignedPaise === 0) continue;
    const isCashOrBank = /cash|bank/i.test(l.groupName);
    const isAsset = l.primaryNature === 'Asset';
    const isLiability = l.primaryNature === 'Liability';
    if ((isCashOrBank || isAsset) && l.closingSignedPaise < 0) {
      negativeLedgers.push({ id: l.id, name: l.name, groupName: l.groupName, closingSignedPaise: l.closingSignedPaise, expectedSide: 'Dr' });
    } else if (isLiability && l.closingSignedPaise > 0) {
      negativeLedgers.push({ id: l.id, name: l.name, groupName: l.groupName, closingSignedPaise: l.closingSignedPaise, expectedSide: 'Cr' });
    }
  }

  let overdueBills: ExceptionOverdueBillRow[] = [];
  try {
    overdueBills = db.prepare(`
      SELECT br.bill_name as billName, br.ledger_id as ledgerId, COALESCE(l.name, '') as ledgerName,
        br.due_date as dueDate,
        SUM(CASE WHEN br.ref_type = 'New Ref' THEN br.amount_paise ELSE -br.amount_paise END) as pendingPaise,
        CAST(julianday(?) - julianday(br.due_date) AS INTEGER) as overdueDays
      FROM bill_references br
      LEFT JOIN ledgers l ON l.id = br.ledger_id
      LEFT JOIN vouchers v ON v.id = br.voucher_id
      WHERE (v.id IS NULL OR (v.is_cancelled = 0 AND v.is_optional = 0))
        AND br.due_date IS NOT NULL AND br.due_date != '' AND br.due_date < ?
      GROUP BY br.ledger_id, br.bill_name
      HAVING pendingPaise > 0
      ORDER BY overdueDays DESC
      LIMIT 150
    `).all(asOfDate, asOfDate) as ExceptionOverdueBillRow[];
  } catch {
    overdueBills = [];
  }

  const cancelledVouchers = db.prepare(`
    SELECT id, voucher_type as voucherType, voucher_number as voucherNumber, date,
      total_paise as totalPaise, COALESCE(narration, '') as narration
    FROM vouchers
    WHERE is_cancelled = 1
    ORDER BY date DESC, voucher_number DESC
    LIMIT 200
  `).all() as ExceptionCancelledVoucherRow[];

  const missingHsn = db.prepare(`
    SELECT id as entityId, name FROM stock_items
    WHERE is_active = 1 AND (hsn_code IS NULL OR TRIM(hsn_code) = '')
    LIMIT 100
  `).all() as Array<{ entityId: string; name: string }>;

  const unmappedLedgers = db.prepare(`
    SELECT id as entityId, name FROM ledgers
    WHERE is_active = 1 AND (group_id IS NULL OR TRIM(group_id) = '')
    LIMIT 100
  `).all() as Array<{ entityId: string; name: string }>;

  const missingCompliance: ExceptionComplianceRow[] = [
    ...missingHsn.map((x) => ({ kind: 'MISSING_HSN' as const, entityId: x.entityId, name: x.name, detail: 'Missing HSN / SAC code' })),
    ...unmappedLedgers.map((x) => ({ kind: 'UNMAPPED_LEDGER' as const, entityId: x.entityId, name: x.name, detail: 'Ledger not mapped to an Account Group' }))
  ];

  return {
    negativeStock: stockRows,
    negativeLedgers,
    overdueBills,
    cancelledVouchers,
    missingCompliance
  };
}
