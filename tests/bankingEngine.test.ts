/**
 * LekhaPro: Banking & Cash Engine Vitest Test Suite
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  createChequeBook,
  issueCheque,
  updateChequeStatus,
  handleChequeBounce,
  getChequeRegister,
  saveChequePrintConfig,
  getChequePrintConfig
} from '../electron/engine/banking/chequeEngine';
import {
  reconcileVoucherEntry,
  computeBrsStatement
} from '../electron/engine/banking/reconciliationEngine';
import {
  importStatementLines,
  autoMatchStatementLines
} from '../electron/engine/banking/statementAutoMatch';
import {
  recordCashCount,
  checkCashInHandLimit,
  calculateDenominationTotalPaise
} from '../electron/engine/banking/cashControlEngine';
import {
  generateUpiQrString,
  generateVendorPaymentCsv
} from '../electron/engine/banking/paymentAdviceEngine';

describe('Phase 10: Banking, Cash Controls & Statement Auto-Match', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_banking.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    // Seed account groups
    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES 
        ('grp_bank', 'Bank Accounts', 'Asset'),
        ('grp_cash', 'Cash-in-Hand', 'Asset'),
        ('grp_creditors', 'Sundry Creditors', 'Liability'),
        ('grp_debtors', 'Sundry Debtors', 'Asset')
    `).run();

    // Seed voucher type
    db.prepare(`
      INSERT INTO voucher_types (id, name, category)
      VALUES ('vtype_bank', 'Payment', 'Payment')
    `).run();

    // Seed master bank & cash ledgers
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, bank_name, bank_account_no, bank_ifsc)
      VALUES 
        ('led_hdfc', 'HDFC Bank A/c', 'grp_bank', 50000000, 'Dr', 'HDFC Bank', '5010022334455', 'HDFC0001234'),
        ('led_cash', 'Main Cash A/c', 'grp_cash', 10000000, 'Dr', NULL, NULL, NULL),
        ('led_vendor', 'Acme Supplies', 'grp_creditors', 0, 'Cr', 'ICICI Bank', '0011223344', 'ICIC0000011'),
        ('led_customer', 'Zenith Retail', 'grp_debtors', 0, 'Dr', NULL, NULL, NULL)
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('10.1: manages cheque books and issues cheques sequentially', () => {
    const book = createChequeBook(db, {
      ledgerId: 'led_hdfc',
      bookName: 'HDFC Book 1',
      seriesFrom: 100001,
      seriesTo: 100003
    });
    expect(book.next_cheque_no).toBe(100001);
    expect(book.status).toBe('active');

    const chq1 = issueCheque(db, {
      bankLedgerId: 'led_hdfc',
      chequeBookId: book.id,
      chequeNo: '100001',
      date: '2026-04-05',
      payee: 'Acme Supplies',
      amountPaise: 2500000
    });
    expect(chq1.status).toBe('issued');

    const updatedBook1 = db.prepare('SELECT * FROM cheque_books WHERE id = ?').get(book.id) as any;
    expect(updatedBook1.next_cheque_no).toBe(100002);
    expect(updatedBook1.status).toBe('active');

    // Issue until exhausted
    issueCheque(db, { bankLedgerId: 'led_hdfc', chequeBookId: book.id, chequeNo: '100002', date: '2026-04-06', payee: 'Vendor 2', amountPaise: 100000 });
    issueCheque(db, { bankLedgerId: 'led_hdfc', chequeBookId: book.id, chequeNo: '100003', date: '2026-04-07', payee: 'Vendor 3', amountPaise: 100000 });

    const exhaustedBook = db.prepare('SELECT * FROM cheque_books WHERE id = ?').get(book.id) as any;
    expect(exhaustedBook.status).toBe('exhausted');
  });

  it('10.1 & 10.5: handles cheque clearing, bounce and register querying', () => {
    const chq = issueCheque(db, {
      bankLedgerId: 'led_hdfc',
      chequeNo: '200001',
      date: '2026-05-01',
      payee: 'Acme Supplies',
      amountPaise: 1500000,
      isPostDated: true
    });

    const cleared = updateChequeStatus(db, {
      chequeRegisterId: chq.id,
      status: 'cleared',
      clearingDate: '2026-05-05'
    });
    expect(cleared.status).toBe('cleared');
    expect(cleared.clearing_date).toBe('2026-05-05');

    const bouncedChq = issueCheque(db, {
      bankLedgerId: 'led_hdfc',
      chequeNo: '200002',
      date: '2026-05-02',
      payee: 'Defaulter Corp',
      amountPaise: 500000
    });

    const bounced = handleChequeBounce(db, {
      chequeRegisterId: bouncedChq.id,
      bounceReason: 'Insufficient funds'
    });
    expect(bounced.status).toBe('bounced');
    expect(bounced.bounce_reason).toBe('Insufficient funds');

    const reg = getChequeRegister(db, { bankLedgerId: 'led_hdfc' });
    expect(reg.length).toBe(2);
  });

  it('10.4: configures and retrieves cheque printing layout', () => {
    const layout = {
      date: { x: 150, y: 15, letterSpacing: 2 },
      payee: { x: 25, y: 35, maxWidth: 120 },
      amountFigures: { x: 150, y: 50 },
      amountWordsLine1: { x: 30, y: 45 },
      crossing: { x: 20, y: 10, text: 'A/C PAYEE ONLY' }
    };

    saveChequePrintConfig(db, {
      bankLedgerId: 'led_hdfc',
      bankName: 'HDFC Bank',
      layout
    });

    const cfg = getChequePrintConfig(db, 'led_hdfc');
    expect(cfg).not.toBeNull();
    expect(cfg?.bank_name).toBe('HDFC Bank');
    const parsed = JSON.parse(cfg!.layout_json);
    expect(parsed.crossing.text).toBe('A/C PAYEE ONLY');
  });

  it('10.6: verifies cash denomination calculation, physical count and limit warning', () => {
    const total = calculateDenominationTotalPaise({
      note500: 10,  // 10 * 500 = 5000 * 100 = 500000
      note200: 5,   // 5 * 200 = 1000 * 100 = 100000
      note100: 20,  // 20 * 100 = 2000 * 100 = 200000
      coins: 5000   // 5000 paise = ₹50
    });
    expect(total).toBe(805000); // ₹8,050.00

    const record = recordCashCount(db, {
      cashLedgerId: 'led_cash',
      date: '2026-04-10',
      denominations: { note500: 200 }, // ₹1,00,000 (10000000 paise)
      narration: 'Day-end drawer verification',
      verifiedBy: 'Cashier 1'
    });

    expect(record.total_physical_paise).toBe(10000000);
    expect(record.system_balance_paise).toBe(10000000);
    expect(record.discrepancy_paise).toBe(0);

    const limitCheck = checkCashInHandLimit(db, 'led_cash', 5000000); // 50k limit vs 100k balance
    expect(limitCheck.exceeds).toBe(true);
    expect(limitCheck.excessPaise).toBe(5000000);
  });

  it('10.7 & 10.8: generates UPI QR strings and vendor payment batch CSVs', () => {
    const qr = generateUpiQrString({
      upiId: 'merchant@hdfcbank',
      payeeName: 'LekhaPro Retail',
      amountPaise: 45050,
      transactionNote: 'Bill 101'
    });
    expect(qr).toContain('upi://pay?');
    expect(qr).toContain('pa=merchant%40hdfcbank');
    expect(qr).toContain('am=450.50');

    const csv = generateVendorPaymentCsv([
      { payeeName: 'Acme Traders', accountNo: '1234567890', ifsc: 'HDFC0001234', amountPaise: 1250000, remarks: 'PO-45' }
    ], 'STANDARD');
    expect(csv).toContain('Beneficiary Name,Beneficiary Account No');
    expect(csv).toContain('"Acme Traders"');
    expect(csv).toContain('12500.00');
  });

  it('10.2 & 10.3: 500-line statement auto-matches >= 80% and BRS reconciles to zero diff', () => {
    const insertVch = db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, subtotal_paise, total_paise, created_at, updated_at)
      VALUES (?, 'vtype_bank', 'Payment', ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);
    const insertEntry = db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, narration, voucher_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1. Seed 500 transactions for HDFC Bank (250 Dr receipts, 250 Cr payments)
    const rawStatementLines: any[] = [];
    const tx = db.transaction(() => {
      for (let i = 1; i <= 500; i++) {
        const vId = `vch_recon_${i}`;
        const eId = `ve_recon_${i}`;
        const isCr = i % 2 === 0;
        const amt = (1000 + i * 50) * 100; // distinct paise amount
        const chqNo = `CHQ${100000 + i}`;
        const date = `2026-04-${String((i % 25) + 1).padStart(2, '0')}`;

        insertVch.run(vId, `PMT-${i}`, date, amt, amt);
        insertEntry.run(eId, vId, 0, 'led_hdfc', isCr ? 'Cr' : 'Dr', amt, `Txn ${i} Chq ${chqNo}`, date);
        insertEntry.run(`ve_opp_${i}`, vId, 1, isCr ? 'led_vendor' : 'led_customer', isCr ? 'Dr' : 'Cr', amt, `Contra ${i}`, date);

        // Record cheque in cheque_register
        db.prepare(`
          INSERT INTO cheque_register (id, bank_ledger_id, cheque_no, voucher_id, voucher_entry_id, date, payee, amount_paise, status, created_at, updated_at)
          VALUES (?, 'led_hdfc', ?, ?, ?, ?, ?, ?, 'issued', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).run(`cq_${i}`, chqNo, vId, eId, date, `Payee ${i}`, amt);

        // 90% (450) of these will match in the statement
        if (i <= 450) {
          rawStatementLines.push({
            date,
            description: `Bank transfer ref ${chqNo} to Payee ${i}`,
            refNo: chqNo,
            withdrawalPaise: isCr ? amt : 0,
            depositPaise: isCr ? 0 : amt
          });
        }
      }

      // Add 50 distractor bank charges lines (unmatched in books)
      for (let j = 1; j <= 50; j++) {
        rawStatementLines.push({
          date: '2026-04-28',
          description: `Bank SMS charges batch ${j}`,
          refNo: `CHG${j}`,
          withdrawalPaise: 1500, // ₹15
          depositPaise: 0
        });
      }
    });
    tx();

    // 2. Import 500 statement lines
    const importRes = importStatementLines(db, 'led_hdfc', rawStatementLines);
    expect(importRes.importedCount).toBe(500);

    // Verify duplicate import protection
    const dupRes = importStatementLines(db, 'led_hdfc', rawStatementLines);
    expect(dupRes.duplicateCount).toBe(500);
    expect(dupRes.importedCount).toBe(0);

    // 3. Run Auto-Match engine
    const matchRes = autoMatchStatementLines(db, 'led_hdfc', { dateWindowDays: 15, autoApplyThreshold: 80 });
    // Expect at least 80% matching (450 out of 500 = 90% matched)
    expect(matchRes.matchPercentage).toBeGreaterThanOrEqual(80);
    expect(matchRes.matchedCount).toBe(450);

    // 4. Compute BRS statement and check balance to zero difference
    const brs = computeBrsStatement(db, { bankLedgerId: 'led_hdfc', asOfDate: '2026-04-30' });
    expect(brs.bankLedgerName).toBe('HDFC Bank A/c');
    expect(brs.differencePaise).toBe(0);
    // 50 book entries (451 to 500) were unreconciled in the bank statement
    expect(brs.unreconciledEntries.length).toBe(50);
  });
});
