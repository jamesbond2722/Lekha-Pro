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

export function getPendingBillsForLedger(
  db: SqliteDatabase,
  ledgerId: string,
  asOnDate = new Date().toISOString().slice(0, 10)
): PendingBill[] {
  // 1. Get all base bills (NewRef and Advance) sorted by due date, voucher date, and insertion order
  const baseRefs = db.prepare(`
    SELECT br.ref_name, br.ref_type, br.amount_paise, br.type, br.due_date, v.date
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    WHERE br.ledger_id = ? AND br.ref_type IN ('NewRef', 'Advance') AND v.is_cancelled = 0
    ORDER BY COALESCE(br.due_date, v.date) ASC, v.date ASC, br.rowid ASC
  `).all(ledgerId) as any[];

  // 2. Get all adjustments (AgstRef)
  const adjRefs = db.prepare(`
    SELECT br.ref_name, SUM(br.amount_paise) as cleared_total
    FROM bill_references br
    JOIN vouchers v ON br.voucher_id = v.id
    WHERE br.ledger_id = ? AND br.ref_type = 'AgstRef' AND v.is_cancelled = 0
    GROUP BY br.ref_name
  `).all(ledgerId) as { ref_name: string; cleared_total: number }[];

  const clearedMap = new Map<string, number>();
  for (const adj of adjRefs) {
    clearedMap.set(adj.ref_name, adj.cleared_total);
  }

  const results: PendingBill[] = [];

  for (const b of baseRefs) {
    const cleared = clearedMap.get(b.ref_name) || 0;
    const pending = b.amount_paise - cleared;

    if (pending > 0) {
      let overdueDays = 0;
      if (b.due_date) {
        const diffMs = new Date(asOnDate).getTime() - new Date(b.due_date).getTime();
        overdueDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      }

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
