import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { postTrustAccountingVoucher } from './trustLedgerHelper';

export interface TrustFundRow {
  id: string;
  name: string;
  fundType: 'CORPUS' | 'EARMARKED' | 'GENERAL' | 'GRANT';
  openingBalancePaise: number;
  receivedPaise: number;
  utilizedPaise: number;
  closingBalancePaise: number;
  notes?: string | null;
  voucherId?: string | null;
}

export interface TrustDonationRow {
  id: string;
  receiptNo: string;
  donationDate: string;
  donorName: string;
  donorPan: string | null;
  donorAddress: string | null;
  sectionCode: string;
  fundId: string | null;
  fundName?: string | null;
  paymentMode: string;
  amountPaise: number;
  form10bdReported: boolean;
  voucherId?: string | null;
}

function mapFundRow(r: any, voucherId?: string | null): TrustFundRow {
  return {
    id: r.id,
    name: r.name,
    fundType: r.fund_type,
    openingBalancePaise: r.opening_balance_paise,
    receivedPaise: r.received_paise,
    utilizedPaise: r.utilized_paise,
    closingBalancePaise: r.opening_balance_paise + r.received_paise - r.utilized_paise,
    notes: r.notes,
    ...(voucherId !== undefined ? { voucherId } : {})
  };
}

export function saveTrustFund(
  db: SqliteDatabase,
  input: { name: string; fundType: 'CORPUS' | 'EARMARKED' | 'GENERAL' | 'GRANT'; openingBalancePaise?: number; notes?: string }
): TrustFundRow {
  const nm = input.name.trim();
  if (!nm) throw new Error('Fund name is required.');
  const existing = db.prepare('SELECT * FROM trust_funds WHERE name = ?').get(nm) as any;
  const id = existing?.id || `fund_${crypto.randomUUID()}`;
  const open = Math.max(0, Math.round(input.openingBalancePaise || 0));

  return withAudit<TrustFundRow>({
    db,
    entityType: 'TRUST_FUND',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing || null,
    operation: () => {
      db.prepare(`
        INSERT INTO trust_funds (id, name, fund_type, opening_balance_paise, notes)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(name) DO UPDATE SET
          fund_type = excluded.fund_type,
          opening_balance_paise = excluded.opening_balance_paise,
          notes = excluded.notes,
          updated_at = CURRENT_TIMESTAMP
      `).run(id, nm, input.fundType, open, input.notes || null);
      return mapFundRow(db.prepare('SELECT * FROM trust_funds WHERE name = ?').get(nm));
    },
    loadAfter: (res) => res
  });
}

export function listTrustFunds(db: SqliteDatabase): TrustFundRow[] {
  const rows = db.prepare('SELECT * FROM trust_funds ORDER BY fund_type ASC, name ASC').all() as any[];
  return rows.map((r) => mapFundRow(r));
}

export function recordFundMovement(
  db: SqliteDatabase,
  input: {
    fundId: string;
    kind: 'RECEIVED' | 'UTILIZED';
    amountPaise: number;
    date?: string;
    paymentMode?: string;
    bankOrCashLedgerId?: string;
    counterLedgerId?: string;
  }
): TrustFundRow {
  const amt = Math.round(input.amountPaise);
  if (amt <= 0) throw new Error('Fund movement amount must be positive.');
  const before = db.prepare('SELECT * FROM trust_funds WHERE id = ?').get(input.fundId) as any;
  if (!before) throw new Error('Trust fund not found.');

  return withAudit<TrustFundRow>({
    db,
    entityType: 'TRUST_FUND',
    entityId: input.fundId,
    action: 'ALTER',
    loadBefore: () => before,
    operation: () => {
      const col = input.kind === 'RECEIVED' ? 'received_paise' : 'utilized_paise';
      db.prepare(`UPDATE trust_funds SET ${col} = ${col} + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(amt, input.fundId);

      const isReceipt = input.kind === 'RECEIVED';
      const voucherId = postTrustAccountingVoucher(db, {
        kind: isReceipt ? 'RECEIPT' : 'PAYMENT',
        date: input.date || new Date().toISOString().slice(0, 10),
        amountPaise: amt,
        narration: `Trust Fund (${before.name}) ${isReceipt ? 'Receipt' : 'Utilization'}`,
        paymentMode: input.paymentMode,
        preferredName: before.name,
        bankOrCashLedgerId: input.bankOrCashLedgerId,
        counterLedgerId: input.counterLedgerId
      });

      return mapFundRow(db.prepare('SELECT * FROM trust_funds WHERE id = ?').get(input.fundId), voucherId);
    },
    loadAfter: (res) => res
  });
}

export function recordDonationReceipt(
  db: SqliteDatabase,
  input: {
    donorName: string;
    donorPan?: string;
    donorAddress?: string;
    donationDate?: string;
    sectionCode?: string;
    fundId?: string | null;
    paymentMode?: string;
    amountPaise: number;
    bankOrCashLedgerId?: string;
    counterLedgerId?: string;
  }
): TrustDonationRow {
  const donor = input.donorName.trim();
  const amt = Math.round(input.amountPaise);
  if (!donor || amt <= 0) throw new Error('Donor name and positive donation amount are required.');
  const pan = input.donorPan?.trim().toUpperCase() || null;
  if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan)) {
    throw new Error(`Invalid donor PAN format: ${pan}`);
  }

  const id = `don_${crypto.randomUUID()}`;
  const date = input.donationDate || new Date().toISOString().slice(0, 10);

  return withAudit({
    db,
    entityType: 'TRUST_DONATION',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      const cnt = (db.prepare('SELECT COUNT(*) as c FROM trust_donations').get() as { c: number })?.c || 0;
      const receiptNo = `DON-${String(cnt + 1).padStart(4, '0')}`;
      db.prepare(`
        INSERT INTO trust_donations (id, receipt_no, donation_date, donor_name, donor_pan, donor_address, section_code, fund_id, payment_mode, amount_paise)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, receiptNo, date, donor, pan, input.donorAddress?.trim() || null, input.sectionCode || 'Sec 133 (80G)', input.fundId || null, input.paymentMode || 'Bank Transfer', amt);

      let fundNameHint = 'Donations';
      if (input.fundId) {
        db.prepare('UPDATE trust_funds SET received_paise = received_paise + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(amt, input.fundId);
        const fRow = db.prepare('SELECT name FROM trust_funds WHERE id = ?').get(input.fundId) as { name?: string } | undefined;
        if (fRow?.name) fundNameHint = fRow.name;
      }

      const voucherId = postTrustAccountingVoucher(db, {
        kind: 'RECEIPT',
        date,
        amountPaise: amt,
        referenceNo: receiptNo,
        narration: `${input.sectionCode || 'Sec 133 (80G)'} Donation from ${donor}`,
        paymentMode: input.paymentMode || 'Bank Transfer',
        preferredName: fundNameHint,
        bankOrCashLedgerId: input.bankOrCashLedgerId,
        counterLedgerId: input.counterLedgerId
      });

      const row = db.prepare(`
        SELECT td.*, tf.name AS fund_name FROM trust_donations td LEFT JOIN trust_funds tf ON td.fund_id = tf.id WHERE td.id = ?
      `).get(id) as any;
      return {
        id: row.id,
        receiptNo: row.receipt_no,
        donationDate: row.donation_date,
        donorName: row.donor_name,
        donorPan: row.donor_pan,
        donorAddress: row.donor_address,
        sectionCode: row.section_code,
        fundId: row.fund_id,
        fundName: row.fund_name,
        paymentMode: row.payment_mode,
        amountPaise: row.amount_paise,
        form10bdReported: Boolean(row.form10bd_reported),
        voucherId
      };
    },
    loadAfter: (res) => res
  });
}

export function listDonations(db: SqliteDatabase): TrustDonationRow[] {
  const rows = db.prepare(`
    SELECT td.*, tf.name AS fund_name
    FROM trust_donations td
    LEFT JOIN trust_funds tf ON td.fund_id = tf.id
    ORDER BY td.donation_date DESC, td.receipt_no DESC
  `).all() as any[];

  return rows.map((row) => ({
    id: row.id,
    receiptNo: row.receipt_no,
    donationDate: row.donation_date,
    donorName: row.donor_name,
    donorPan: row.donor_pan,
    donorAddress: row.donor_address,
    sectionCode: row.section_code,
    fundId: row.fund_id,
    fundName: row.fund_name,
    paymentMode: row.payment_mode,
    amountPaise: row.amount_paise,
    form10bdReported: Boolean(row.form10bd_reported)
  }));
}

export function markForm10BdReported(db: SqliteDatabase, id: string): { updated: boolean } {
  return withAudit({
    db,
    entityType: 'TRUST_DONATION',
    entityId: id,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT * FROM trust_donations WHERE id = ?').get(id) || null,
    operation: () => {
      const res = db.prepare('UPDATE trust_donations SET form10bd_reported = 1 WHERE id = ?').run(id);
      return { updated: (res?.changes || 0) > 0 };
    },
    loadAfter: (res) => res
  });
}
