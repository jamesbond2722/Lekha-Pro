import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { createChequeBook, issueCheque, handleChequeBounce } from '../electron/engine/banking/chequeEngine';
import { generatePaymentAdvice } from '../electron/engine/banking/paymentAdviceEngine';
import { recordCashCount, checkCashInHandLimit } from '../electron/engine/banking/cashControlEngine';

describe('Phase 4 Banking: Cheque Bounce Accounting, Advice Bills & Cash Controls', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_banking_phase4.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'Sharma Traders Pvt Ltd', '27AABCS1234F1Z5', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES
        ('grp_bank', 'Bank Accounts', 'Asset'),
        ('grp_cash', 'Cash-in-Hand', 'Asset'),
        ('grp_creditors', 'Sundry Creditors', 'Liability'),
        ('grp_exp', 'Indirect Expenses', 'Expense')
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category)
      VALUES
        ('vtype_pmt', 'Payment', 'Payment'),
        ('vtype_jrn', 'Journal', 'Journal')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, bank_name, bank_account_no, bank_ifsc)
      VALUES
        ('led_hdfc', 'HDFC Bank A/c', 'grp_bank', 50000000, 'Dr', 'HDFC Bank', '50100112233', 'HDFC0000101'),
        ('led_cash', 'Main Cash', 'grp_cash', 25000000, 'Dr', NULL, NULL, NULL),
        ('led_vendor', 'Bharat Steels', 'grp_creditors', 0, 'Cr', 'SBI', '30011223344', 'SBIN0000456'),
        ('led_charges', 'Bank Charges', 'grp_exp', 0, 'Dr', NULL, NULL, NULL)
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('4.1: cheque bounce atomically posts reversal journal and bank bounce charges', () => {
    const book = createChequeBook(db, { ledgerId: 'led_hdfc', bookName: 'HDFC Main', seriesFrom: 100001, seriesTo: 100010 });
    const pmt = postVoucher(db, {
      voucherTypeId: 'vtype_pmt',
      voucherType: 'Payment',
      date: '2026-04-10',
      partyLedgerId: 'led_vendor',
      chequeNo: '100001',
      narration: 'Vendor settlement',
      entries: [
        { ledgerId: 'led_vendor', type: 'Dr', amountPaise: 1500000 },
        { ledgerId: 'led_hdfc', type: 'Cr', amountPaise: 1500000 }
      ]
    });
    expect(pmt.success).toBe(true);

    const chq = issueCheque(db, {
      bankLedgerId: 'led_hdfc',
      chequeBookId: book.id,
      chequeNo: '100001',
      voucherId: pmt.voucherId,
      date: '2026-04-10',
      payee: 'Bharat Steels',
      amountPaise: 1500000
    });

    const bounced = handleChequeBounce(db, {
      chequeRegisterId: chq.id,
      bounceReason: 'Exceeds Arrangement',
      bounceChargesPaise: 29500,
      bankChargesLedgerId: 'led_charges',
      autoReverseVoucher: true,
      bounceDate: '2026-04-12'
    });

    expect(bounced.status).toBe('bounced');
    expect(bounced.bounce_reason).toBe('Exceeds Arrangement');
    expect(bounced.reversalVoucherId).toBeTruthy();
    expect(bounced.chargesVoucherId).toBeTruthy();

    const revEntries = db.prepare('SELECT ledger_id, type, amount_paise FROM voucher_entries WHERE voucher_id = ?')
      .all(bounced.reversalVoucherId) as Array<{ ledger_id: string; type: string; amount_paise: number }>;
    expect(revEntries).toEqual(
      expect.arrayContaining([
        { ledger_id: 'led_hdfc', type: 'Dr', amount_paise: 1500000 },
        { ledger_id: 'led_vendor', type: 'Cr', amount_paise: 1500000 }
      ])
    );

    const chgEntries = db.prepare('SELECT ledger_id, type, amount_paise FROM voucher_entries WHERE voucher_id = ?')
      .all(bounced.chargesVoucherId) as Array<{ ledger_id: string; type: string; amount_paise: number }>;
    expect(chgEntries).toEqual(
      expect.arrayContaining([
        { ledger_id: 'led_charges', type: 'Dr', amount_paise: 29500 },
        { ledger_id: 'led_hdfc', type: 'Cr', amount_paise: 29500 }
      ])
    );
  });

  it('4.2: payment advice includes company info, bank ledger and adjusted bills', () => {
    const pmt = postVoucher(db, {
      voucherTypeId: 'vtype_pmt',
      voucherType: 'Payment',
      date: '2026-04-14',
      partyLedgerId: 'led_vendor',
      chequeNo: '100002',
      entries: [
        { ledgerId: 'led_vendor', type: 'Dr', amountPaise: 750000 },
        { ledgerId: 'led_hdfc', type: 'Cr', amountPaise: 750000 }
      ],
      billReferences: [
        { ledgerId: 'led_vendor', refType: 'AgstRef', refName: 'INV-2026-88', amountPaise: 750000, type: 'Dr' }
      ]
    });
    expect(pmt.success).toBe(true);

    const advice = generatePaymentAdvice(db, pmt.voucherId!);
    expect(advice.companyName).toBe('Sharma Traders Pvt Ltd');
    expect(advice.partyName).toBe('Bharat Steels');
    expect(advice.partyIfsc).toBe('SBIN0000456');
    expect(advice.bankLedgerName).toBe('HDFC Bank A/c');
    expect(advice.bills).toEqual([
      { refType: 'AgstRef', refName: 'INV-2026-88', amountPaise: 750000, type: 'Dr' }
    ]);
  });

  it('4.3: detects cash limit breach and records denomination discrepancy cleanly', () => {
    const limitRes = checkCashInHandLimit(db, 'led_cash', 20000000);
    expect(limitRes.exceeds).toBe(true);
    expect(limitRes.excessPaise).toBe(5000000);

    const count = recordCashCount(db, {
      cashLedgerId: 'led_cash',
      date: '2026-04-15',
      denominations: { note500: 500 }, // 500 * 500 = Rs 2,50,000
      verifiedBy: 'Ramesh'
    });
    expect(count.total_physical_paise).toBe(25000000);
    expect(count.discrepancy_paise).toBe(0);
  });
});
