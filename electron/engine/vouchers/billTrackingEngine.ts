import type { SqliteDatabase } from '../types';
import { withAudit } from '../audit/withAudit';

export interface PendingBill {
  refName: string;
  refType: 'NewRef' | 'Advance' | 'OnAccount';
  date: string;
  dueDate?: string | null;
  type: 'Dr' | 'Cr';
  originalPaise: number;
  clearedPaise: number;
  pendingPaise: number;
  overdueDays: number;
}

export interface BillAllocation {
  refType: 'NewRef' | 'AgstRef' | 'Advance' | 'OnAccount';
  refName: string;
  amountPaise: number;
  type: 'Dr' | 'Cr';
  dueDate?: string;
}

function isoDayDiff(dueDateIso: string, asOnDateIso: string): number {
  const m1 = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dueDateIso || '').trim());
  const m2 = /^(\d{4})-(\d{2})-(\d{2})$/.exec((asOnDateIso || '').trim());
  if (!m1 || !m2) {
    const diffMs = new Date(asOnDateIso).getTime() - new Date(dueDateIso).getTime();
    return Number.isNaN(diffMs) ? 0 : Math.max(0, Math.floor(diffMs / 86400000));
  }
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.max(0, Math.floor((t2 - t1) / 86400000));
}

export function getPendingBillsForLedger(
  db: SqliteDatabase,
  ledgerId: string,
  asOnDate = new Date().toISOString().slice(0, 10),
  excludeVoucherId?: string
): PendingBill[] {
  const exclSql = excludeVoucherId ? ' AND v.id != ?' : '';
  const baseParams = excludeVoucherId ? [ledgerId, asOnDate, excludeVoucherId] : [ledgerId, asOnDate];

  // 1. Get all base bills (NewRef, Advance, plus Tally Ledger Opening Bills) up to asOnDate
  const openingRefs = db.prepare(`
    SELECT lob.ref_name, 'NewRef' as ref_type, lob.amount_paise, lob.type, lob.due_date, lob.bill_date as date, lob.rowid as sort_id
    FROM ledger_opening_bills lob
    WHERE lob.ledger_id = ? AND lob.bill_date <= ?
    ORDER BY COALESCE(lob.due_date, lob.bill_date) ASC, lob.bill_date ASC, lob.rowid ASC
  `).all(ledgerId, asOnDate) as any[];

  const voucherBaseRefs = db.prepare(`
    SELECT br.ref_name, br.ref_type, br.amount_paise, br.type, br.due_date, v.date
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    WHERE br.ledger_id = ? AND br.ref_type IN ('NewRef', 'Advance')
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0 AND v.date <= ?${exclSql}
    ORDER BY COALESCE(br.due_date, v.date) ASC, v.date ASC, br.rowid ASC
  `).all(...baseParams) as any[];
  const baseRefs = [...openingRefs, ...voucherBaseRefs];

  // 2. Get all adjustments (AgstRef) up to asOnDate
  const adjRefs = db.prepare(`
    SELECT br.ref_name, SUM(br.amount_paise) as cleared_total
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    WHERE br.ledger_id = ? AND br.ref_type = 'AgstRef'
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0 AND v.date <= ?${exclSql}
    GROUP BY br.ref_name
  `).all(...baseParams) as { ref_name: string; cleared_total: number }[];

  const clearedMap = new Map<string, number>();
  for (const adj of adjRefs) {
    clearedMap.set(adj.ref_name, adj.cleared_total);
  }

  const results: PendingBill[] = [];

  for (const b of baseRefs) {
    const avail = clearedMap.get(b.ref_name) || 0;
    const cleared = Math.min(b.amount_paise, avail);
    clearedMap.set(b.ref_name, avail - cleared);
    const pending = b.amount_paise - cleared;

    if (pending > 0) {
      const overdueDays = b.due_date ? isoDayDiff(b.due_date, asOnDate) : 0;

      results.push({
        refName: b.ref_name,
        refType: b.ref_type,
        date: b.date,
        dueDate: b.due_date,
        type: b.type,
        originalPaise: b.amount_paise,
        clearedPaise: cleared,
        pendingPaise: pending,
        overdueDays
      });
    }
  }

  return results;
}

export interface OutstandingBillRow {
  id: string;
  partyId: string;
  partyName: string;
  groupName: string;
  refName: string;
  refType: string;
  date: string;
  dueDate?: string | null;
  type: 'Dr' | 'Cr';
  originalPaise: number;
  clearedPaise: number;
  pendingPaise: number;
  overdueDays: number;
}

export function getBillsOutstandingReport(
  db: SqliteDatabase,
  opts?: { type?: 'receivable' | 'payable' | 'all'; asOnDate?: string }
): OutstandingBillRow[] {
  const asOnDate = opts?.asOnDate || new Date().toISOString().slice(0, 10);
  const billType = opts?.type || 'all';
  const openingRows = db.prepare(`
    SELECT lob.ledger_id, l.name as party_name, COALESCE(g.name, '') as group_name,
           lob.ref_name, 'NewRef' as ref_type, lob.amount_paise, lob.type, lob.due_date, lob.bill_date as date
    FROM ledger_opening_bills lob
    JOIN ledgers l ON lob.ledger_id = l.id
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE lob.bill_date <= ?
    ORDER BY COALESCE(lob.due_date, lob.bill_date) ASC, lob.bill_date ASC, lob.rowid ASC
  `).all(asOnDate) as any[];

  const voucherRows = db.prepare(`
    SELECT br.ledger_id, l.name as party_name, COALESCE(g.name, '') as group_name,
           br.ref_name, br.ref_type, br.amount_paise, br.type, br.due_date, v.date
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    JOIN ledgers l ON br.ledger_id = l.id
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE br.ref_type IN ('NewRef', 'Advance', 'OnAccount') AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0 AND v.date <= ?
    ORDER BY COALESCE(br.due_date, v.date) ASC, v.date ASC, br.rowid ASC
  `).all(asOnDate) as any[];
  const rows = [...openingRows, ...voucherRows];

  const adjRows = db.prepare(`
    SELECT br.ledger_id, br.ref_name, SUM(br.amount_paise) as cleared_total
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    WHERE br.ref_type = 'AgstRef' AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0 AND v.date <= ?
    GROUP BY br.ledger_id, br.ref_name
  `).all(asOnDate) as any[];

  const clearedMap = new Map<string, number>();
  for (const a of adjRows) clearedMap.set(`${a.ledger_id}::${a.ref_name}`, a.cleared_total);

  const out: OutstandingBillRow[] = [];
  rows.forEach((b, idx) => {
    if (billType === 'receivable' && b.type !== 'Dr') return;
    if (billType === 'payable' && b.type !== 'Cr') return;
    const key = `${b.ledger_id}::${b.ref_name}`;
    const avail = b.ref_type === 'OnAccount' ? 0 : (clearedMap.get(key) || 0);
    const cleared = Math.min(b.amount_paise, avail);
    if (b.ref_type !== 'OnAccount') clearedMap.set(key, avail - cleared);
    const pending = b.amount_paise - cleared;
    if (pending <= 0) return;
    const overdueDays = b.due_date ? isoDayDiff(b.due_date, asOnDate) : 0;
    out.push({
      id: `${b.ledger_id}_${b.ref_name}_${idx}`,
      partyId: b.ledger_id,
      partyName: b.party_name,
      groupName: b.group_name,
      refName: b.ref_name,
      refType: b.ref_type,
      date: b.date,
      dueDate: b.due_date,
      type: b.type,
      originalPaise: b.amount_paise,
      clearedPaise: cleared,
      pendingPaise: pending,
      overdueDays
    });
  });
  return out;
}

export function autoAllocateReceipt(
  db: SqliteDatabase,
  opts: {
    ledgerId: string;
    receiptAmountPaise: number;
    receiptType?: 'Dr' | 'Cr'; // Usually Cr for Debtors, Dr for Creditors
    asOnDate?: string;
  }
): BillAllocation[] {
  const pending = getPendingBillsForLedger(db, opts.ledgerId, opts.asOnDate);
  const allocations: BillAllocation[] = [];
  let remaining = opts.receiptAmountPaise;

  for (const bill of pending) {
    if (remaining <= 0) break;
    const allocAmt = Math.min(bill.pendingPaise, remaining);
    allocations.push({
      refType: 'AgstRef',
      refName: bill.refName,
      amountPaise: allocAmt,
      type: opts.receiptType || (bill.type === 'Dr' ? 'Cr' : 'Dr')
    });
    remaining -= allocAmt;
  }

  // Any leftover is treated as OnAccount or Advance
  if (remaining > 0) {
    allocations.push({
      refType: 'OnAccount',
      refName: `OnAcc_${Date.now()}`,
      amountPaise: remaining,
      type: opts.receiptType || 'Cr'
    });
  }

  return allocations;
}

export function recordBillReferences(
  db: SqliteDatabase,
  opts: {
    voucherId: string;
    entryId: string;
    ledgerId: string;
    references: BillAllocation[];
  }
): void {
  const stmt = db.prepare(`
    INSERT INTO bill_references (id, voucher_id, entry_id, ledger_id, ref_type, ref_name, amount_paise, type, due_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const ref of opts.references) {
    if (ref.amountPaise <= 0) continue;
    const id = `bref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    stmt.run(
      id,
      opts.voucherId,
      opts.entryId,
      opts.ledgerId,
      ref.refType,
      ref.refName,
      ref.amountPaise,
      ref.type,
      ref.dueDate ?? null
    );
  }
}

export function transferBillReference(
  db: SqliteDatabase,
  opts: {
    fromLedgerId: string;
    toLedgerId: string;
    refName: string;
    amountPaise: number;
    performedBy?: string;
  }
): void {
  withAudit({
    db,
    entityType: 'BILL_REFERENCE',
    entityId: opts.refName,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT ledger_id FROM bill_references WHERE ref_name = ?').all(opts.refName),
    operation: () => {
      db.prepare(`
        UPDATE bill_references SET ledger_id = ? WHERE ledger_id = ? AND ref_name = ?
      `).run(opts.toLedgerId, opts.fromLedgerId, opts.refName);
    },
    loadAfter: () => db.prepare('SELECT ledger_id FROM bill_references WHERE ref_name = ?').all(opts.refName),
    context: {
      userId: opts.performedBy || 'system',
      reason: `Transferred bill ${opts.refName} from ledger ${opts.fromLedgerId} to ${opts.toLedgerId}`
    }
  });
}
