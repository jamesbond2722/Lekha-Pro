import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { postVoucher } from '../electron/engine/postVoucher';
import { getChequeRegister, createChequeBook, getChequeBooks } from '../electron/engine/banking/chequeEngine';
import { getBrsLedgerRows, reconcileVoucherEntry, unreconcileVoucherEntry, computeBrsStatement } from '../electron/engine/banking/reconciliationEngine';
import { listPostDatedVouchers, regularizePostDatedVoucher } from '../electron/engine/banking/pdcEngine';
import { getAllVouchersQuery } from '../electron/db/queries/voucherQueries';

describe('Phase 14 Engine: BRS, Cheque Books/Register & Post-Dated Vouchers', () => {
  const testDir = path.resolve(__dirname, '../temp_test_phase14_db');
  const testDbPath = path.join(testDir, 'Phase14_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEFAULT_COMPANY.id, DEFAULT_COMPANY.name, DEFAULT_COMPANY.gstin, DEFAULT_COMPANY.state, DEFAULT_COMPANY.stateCode,
      DEFAULT_COMPANY.financialYearStart, DEFAULT_COMPANY.financialYearEnd, DEFAULT_COMPANY.booksBeginningFrom, DEFAULT_COMPANY.baseCurrencySymbol
    );

    for (const g of DEFAULT_GROUPS) {
      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(
        g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0
      );
    }
    for (const l of DEFAULT_LEDGERS) {
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType, l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0
      );
    }
    db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, is_bank_or_cash) VALUES ('led_hdfc_bank', 'HDFC Bank A/c', 'grp_bank_accounts', 1)`).run();
    db.prepare(`INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at) VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run();
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('auto-registers cheque, isolates Post-Dated vouchers until regularized, and persists BRS reconcile/unreconcile', () => {
    const db = getCompanyDb();
    const expense = DEFAULT_LEDGERS.find((l) => !l.isBankOrCash) || DEFAULT_LEDGERS[0];

    createChequeBook(db, { ledgerId: 'led_hdfc_bank', bookName: 'HDFC Main', seriesFrom: 450, seriesTo: 500 });
    expect(getChequeBooks(db, 'led_hdfc_bank').length).toBe(1);

    const pdcRes = postVoucher(db, {
      id: 'v_p14_pdc',
      voucherTypeId: 'vtype_payment',
      voucherType: 'Payment',
      date: '2024-07-10',
      isPostDated: true,
      instrumentType: 'Cheque',
      chequeNo: '000451',
      entries: [
        { id: 've_p14_dr', ledgerId: expense.id, type: 'Dr', amountPaise: 25000 },
        { id: 've_p14_cr', ledgerId: 'led_hdfc_bank', type: 'Cr', amountPaise: 25000 }
      ]
    });
    expect(pdcRes.success).toBe(true);

    expect(listPostDatedVouchers(db).some((p) => p.id === 'v_p14_pdc')).toBe(true);
    expect(getChequeRegister(db, { bankLedgerId: 'led_hdfc_bank', isPostDated: true })[0].cheque_no).toBe('000451');
    expect(getBrsLedgerRows(db, { bankLedgerId: 'led_hdfc_bank' }).length).toBe(0);

    // Regularize PDC -> enters active BRS & books
    regularizePostDatedVoucher(db, 'v_p14_pdc');
    expect(listPostDatedVouchers(db).length).toBe(0);

    const rows = getBrsLedgerRows(db, { bankLedgerId: 'led_hdfc_bank' });
    expect(rows.length).toBe(1);
    expect(rows[0].creditPaise).toBe(25000);
    expect(rows[0].chequeNo).toBe('000451');

    // Reconcile and verify BRS balance & voucher entry bank_date hydration
    reconcileVoucherEntry(db, { voucherEntryId: 've_p14_cr', bankLedgerId: 'led_hdfc_bank', bankDate: '2024-07-12' });
    expect(computeBrsStatement(db, { bankLedgerId: 'led_hdfc_bank', asOfDate: '2024-07-31' }).unclearedChequesIssuedPaise).toBe(0);

    const hydrated = getAllVouchersQuery(db).find((v) => v.id === 'v_p14_pdc');
    expect(hydrated.entries.find((e: any) => e.id === 've_p14_cr').bank_date).toBe('2024-07-12');

    // Unreconcile brings it back to pending uncleared cheques
    unreconcileVoucherEntry(db, 've_p14_cr');
    expect(computeBrsStatement(db, { bankLedgerId: 'led_hdfc_bank', asOfDate: '2024-07-31' }).unclearedChequesIssuedPaise).toBe(25000);
  });
});
