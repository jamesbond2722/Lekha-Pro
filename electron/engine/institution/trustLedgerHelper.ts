import type { SqliteDatabase } from '../../db/types';
import { postVoucher } from '../postVoucher';

export function resolveTrustAccountingLedgers(
  db: SqliteDatabase,
  opts: {
    paymentMode?: string;
    preferredName?: string;
    kind: 'RECEIPT' | 'PAYMENT';
    bankOrCashLedgerId?: string;
    counterLedgerId?: string;
  }
): { cashOrBankId: string | null; counterId: string | null } {
  const isCash = String(opts.paymentMode || '').toLowerCase().includes('cash');
  let cashOrBankId = opts.bankOrCashLedgerId || null;
  if (!cashOrBankId) {
    const bankOrCashRows = db
      .prepare(`
        SELECT l.id, l.name, LOWER(COALESCE(g.name, '')) AS grp
        FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id
        WHERE l.is_active = 1 AND (l.is_bank_or_cash = 1 OR LOWER(COALESCE(g.name, '')) LIKE '%bank%' OR LOWER(COALESCE(g.name, '')) LIKE '%cash%')
      `)
      .all() as Array<{ id: string; name: string; grp: string }>;
    const preferred = bankOrCashRows.find((r) => (isCash ? r.grp.includes('cash') : r.grp.includes('bank')));
    cashOrBankId = (preferred || bankOrCashRows[0])?.id || null;
  }

  let counterId = opts.counterLedgerId || null;
  if (!counterId) {
    const targetNature = opts.kind === 'RECEIPT' ? "('Income', 'Liability')" : "('Expense', 'Liability')";
    const candidates = db
      .prepare(`
        SELECT l.id, LOWER(l.name) AS lname, LOWER(COALESCE(g.name, '')) AS gname
        FROM ledgers l JOIN account_groups g ON l.group_id = g.id
        WHERE l.is_active = 1 AND l.id != ? AND g.nature IN ${targetNature}
      `)
      .all(cashOrBankId || '') as Array<{ id: string; lname: string; gname: string }>;
    const hint = (opts.preferredName || '').toLowerCase();
    const match =
      (hint && candidates.find((c) => c.lname.includes(hint))) ||
      candidates.find((c) => c.lname.includes('donation') || c.lname.includes('grant') || c.lname.includes('corpus') || c.lname.includes('fund')) ||
      candidates[0];
    counterId = match?.id || null;
  }

  return { cashOrBankId, counterId };
}

export function postTrustAccountingVoucher(
  db: SqliteDatabase,
  opts: {
    kind: 'RECEIPT' | 'PAYMENT';
    date: string;
    amountPaise: number;
    referenceNo?: string;
    narration: string;
    paymentMode?: string;
    preferredName?: string;
    bankOrCashLedgerId?: string;
    counterLedgerId?: string;
  }
): string | null {
  const { cashOrBankId, counterId } = resolveTrustAccountingLedgers(db, opts);
  if (!cashOrBankId || !counterId) return null;
  const isReceipt = opts.kind === 'RECEIPT';
  const vch = postVoucher(db, {
    voucherTypeId: '',
    voucherType: isReceipt ? 'Receipt' : 'Payment',
    date: opts.date,
    referenceNo: opts.referenceNo,
    narration: opts.narration,
    entries: [
      { ledgerId: isReceipt ? cashOrBankId : counterId, type: 'Dr', amountPaise: opts.amountPaise },
      { ledgerId: isReceipt ? counterId : cashOrBankId, type: 'Cr', amountPaise: opts.amountPaise }
    ]
  });
  return vch.success ? vch.voucherId || null : null;
}
