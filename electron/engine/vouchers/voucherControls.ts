import type { SqliteDatabase } from '../types';

export function validatePan(pan: string): boolean {
  if (!pan || typeof pan !== 'string') return false;
  const clean = pan.trim().toUpperCase();
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(clean);
}

export function validateGstinChecksum(gstin: string): boolean {
  if (!gstin || typeof gstin !== 'string') return false;
  const clean = gstin.trim().toUpperCase();
  if (clean.length !== 15) return false;

  const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (!regex.test(clean)) return false;

  // Mod 36 checksum calculation
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let factor = 1;
  let sum = 0;

  for (let i = 0; i < 14; i++) {
    const codePoint = chars.indexOf(clean[i]);
    if (codePoint === -1) return false;

    let addend = factor * codePoint;
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / 36) + (addend % 36);
    sum += addend;
  }

  const remainder = sum % 36;
  const checkCodePoint = (36 - remainder) % 36;
  const checkChar = chars[checkCodePoint];

  return clean[14] === checkChar;
}

export function checkDuplicateInvoice(
  db: SqliteDatabase,
  opts: {
    partyLedgerId?: string | null;
    referenceNo?: string | null;
    totalAmountPaise: number;
    excludeVoucherId?: string | null;
  }
): { isDuplicate: boolean; existingVoucherId?: string } {
  if (!opts.partyLedgerId || !opts.referenceNo || !opts.referenceNo.trim()) {
    return { isDuplicate: false };
  }

  let sql = `
    SELECT id FROM vouchers
    WHERE party_ledger_id = ? AND reference_no = ? AND total_paise = ? AND is_cancelled = 0
  `;
  const params: any[] = [opts.partyLedgerId, opts.referenceNo.trim(), opts.totalAmountPaise];
  if (opts.excludeVoucherId) {
    sql += ' AND id != ?';
    params.push(opts.excludeVoucherId);
  }

  const existing = db.prepare(sql).get(...params) as any;
  return {
    isDuplicate: !!existing,
    existingVoucherId: existing?.id
  };
}

export function checkNegativeCash(
  db: SqliteDatabase,
  opts: {
    ledgerId: string;
    withdrawingAmountPaise: number;
    asOnDate?: string;
  }
): { willBeNegative: boolean; currentBalancePaise: number; projectedBalancePaise: number } {
  const ledger = db.prepare(`SELECT opening_balance_paise, opening_balance_type FROM ledgers WHERE id = ?`).get(opts.ledgerId) as any;
  let balance = 0;
  if (ledger) {
    balance = ledger.opening_balance_type === 'Cr' ? -ledger.opening_balance_paise : ledger.opening_balance_paise;
  }

  const movements = db.prepare(`
    SELECT type, SUM(amount_paise) as total
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
    GROUP BY type
  `).all(opts.ledgerId) as { type: string; total: number }[];

  for (const m of movements) {
    if (m.type === 'Dr') balance += m.total;
    else balance -= m.total;
  }

  const projectedBalancePaise = balance - opts.withdrawingAmountPaise;
  return {
    willBeNegative: projectedBalancePaise < 0,
    currentBalancePaise: balance,
    projectedBalancePaise
  };
}

export function checkNegativeStock(
  db: SqliteDatabase,
  opts: {
    itemId: string;
    outgoingQtyMilli: number;
    godownId?: string | null;
  }
): { willBeNegative: boolean; currentStockMilli: number; projectedStockMilli: number } {
  const item = db.prepare(`SELECT opening_qty_milli FROM stock_items WHERE id = ?`).get(opts.itemId) as any;
  let stock = item?.opening_qty_milli || 0;

  let sql = `
    SELECT movement_type, SUM(qty_milli) as total
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND v.is_cancelled = 0 AND v.is_optional = 0
      AND COALESCE(v.voucher_type, '') NOT IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')
  `;
  const params: any[] = [opts.itemId];

  if (opts.godownId) {
    sql += ' AND sm.godown_id = ?';
    params.push(opts.godownId);
  }

  sql += ' GROUP BY movement_type';
  const movements = db.prepare(sql).all(...params) as { movement_type: string; total: number }[];

  for (const m of movements) {
    if (m.movement_type === 'IN') stock += m.total;
    else stock -= m.total;
  }

  const projectedStockMilli = stock - opts.outgoingQtyMilli;
  return {
    willBeNegative: projectedStockMilli < 0,
    currentStockMilli: stock,
    projectedStockMilli
  };
}

export function checkCreditLimit(
  db: SqliteDatabase,
  opts: {
    partyLedgerId: string;
    newBillAmountPaise: number;
  }
): { creditLimitExceeded: boolean; creditLimitPaise: number; currentDuesPaise: number } {
  const ledger = db.prepare(`SELECT credit_limit_paise FROM ledgers WHERE id = ?`).get(opts.partyLedgerId) as any;
  const creditLimitPaise = ledger?.credit_limit_paise || 0;
  if (creditLimitPaise <= 0) {
    return { creditLimitExceeded: false, creditLimitPaise: 0, currentDuesPaise: 0 };
  }

  const due = db.prepare(`
    SELECT SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE -ve.amount_paise END) as balance
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ? AND v.is_cancelled = 0
  `).get(opts.partyLedgerId) as any;

  const currentDuesPaise = Math.max(0, due?.balance || 0);
  const projectedDues = currentDuesPaise + opts.newBillAmountPaise;

  return {
    creditLimitExceeded: projectedDues > creditLimitPaise,
    creditLimitPaise,
    currentDuesPaise
  };
}
