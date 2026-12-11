import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { 
  openCompanyDatabase, 
  closeCompanyDatabase, 
  getCompanyDb, 
  runInCompanyTransaction 
} from '../electron/db/dbManager';
import { executeNamedQuery } from '../electron/db/queries';
import { CompanySettingsRecord, LedgerRecord } from '../electron/db/types';

describe('SQLite Database Layer (better-sqlite3)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_db_database');
  const testDbPath = path.join(testDir, 'Apex_Test_Company.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) {
      try {
        fs.rmSync(testDir, { recursive: true, force: true });
      } catch {
        // Ignore file lock delay if any
      }
    }
  });

  it('opens company file, sets WAL pragmas, and applies migrations', () => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }

    const openResult = openCompanyDatabase(testDbPath, migrationsDir);
    expect(openResult.success).toBe(true);
    expect(openResult.version).toBeGreaterThanOrEqual(2);

    const db = getCompanyDb();

    // Verify WAL mode
    const journalMode = db.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
    expect(journalMode.journal_mode.toLowerCase()).toBe('wal');

    // Verify foreign keys enabled
    const foreignKeys = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
    expect(foreignKeys.foreign_keys).toBe(1);

    // Verify user_version
    const userVersion = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(userVersion.user_version).toBeGreaterThanOrEqual(2);
  });

  it('inserts one company settings record and reads it back', () => {
    const db = getCompanyDb();

    const companyData: CompanySettingsRecord = {
      id: 'current',
      company_name: 'Apex Test Corporation Pvt Ltd',
      trade_name: 'Apex Test Hardware',
      gstin: '27AABCA1234F1Z5',
      state: 'Maharashtra',
      state_code: '27',
      pan_number: 'AABCA1234F',
      address: 'Plot 42, MIDC, Andheri East, Mumbai - 400093',
      phone: '+91 98200 12345',
      email: 'accounts@apextest.in',
      financial_year_start: '2024-04-01',
      financial_year_end: '2025-03-31',
      books_beginning_from: '2024-04-01',
      base_currency_symbol: '₹'
    };

    const saved = executeNamedQuery(db, 'company:saveSettings', companyData);
    expect(saved.company_name).toBe('Apex Test Corporation Pvt Ltd');
    expect(saved.gstin).toBe('27AABCA1234F1Z5');

    const fetched = executeNamedQuery(db, 'company:getSettings');
    expect(fetched).not.toBeNull();
    expect(fetched.company_name).toBe('Apex Test Corporation Pvt Ltd');
    expect(fetched.state_code).toBe('27');
  });

  it('inserts one account group and one ledger, and reads them back with integer paise', () => {
    const db = getCompanyDb();

    // Insert required parent group first
    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_test_bank', 'Bank Accounts', 'Asset', 0, 1)
    `).run();

    const ledgerData: LedgerRecord = {
      id: 'led_test_hdfc',
      name: 'HDFC Bank Current Account',
      alias: 'HDFC Bank',
      group_id: 'grp_test_bank',
      opening_balance_paise: 45000000, // ₹4,50,000.00 (Integer paise)
      opening_balance_type: 'Dr',
      is_bank_or_cash: 1,
      is_tax_ledger: 0,
      tax_rate_percent: 0,
      gstin: null,
      state: 'Maharashtra',
      state_code: '27',
      pan: null,
      address: 'Andheri East Branch',
      phone: null,
      email: null,
      is_active: 1
    };

    const inserted = executeNamedQuery(db, 'ledger:insert', ledgerData);
    expect(inserted.id).toBe('led_test_hdfc');
    expect(inserted.name).toBe('HDFC Bank Current Account');
    expect(inserted.opening_balance_paise).toBe(45000000);
    expect(Number.isInteger(inserted.opening_balance_paise)).toBe(true);

    const fetched = executeNamedQuery(db, 'ledger:getById', { id: 'led_test_hdfc' });
    expect(fetched).not.toBeNull();
    expect(fetched.name).toBe('HDFC Bank Current Account');
    expect(fetched.opening_balance_paise).toBe(45000000);
  });

  it('runs inside SQLite transaction and enforces double-entry invariants (Rule 5)', () => {
    const db = getCompanyDb();

    // Insert capital group and ledger
    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES ('grp_test_cap', 'Capital Account', 'Liability', 0, 1)
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES ('led_test_cap', 'Owner Capital', 'grp_test_cap', 0, 'Cr')
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vchtype_rcpt', 'Receipt', 'Receipt', 'Auto')
    `).run();

    // Balanced voucher: Total Dr (100000) == Total Cr (100000)
    const balancedVoucher = runInCompanyTransaction((txDb) => {
      return executeNamedQuery(txDb, 'voucher:insert', {
        voucher: {
          id: 'vch_test_001',
          voucher_type_id: 'vchtype_rcpt',
          voucher_type: 'Receipt',
          voucher_number: 'RCPT/001',
          date: '2024-11-01',
          subtotal_paise: 100000,
          cgst_paise: 0,
          sgst_paise: 0,
          igst_paise: 0,
          round_off_paise: 0,
          total_paise: 100000,
          is_interstate: 0,
          is_cancelled: 0
        },
        entries: [
          { id: 've_1', entry_index: 0, ledger_id: 'led_test_hdfc', type: 'Dr', amount_paise: 100000 },
          { id: 've_2', entry_index: 1, ledger_id: 'led_test_cap', type: 'Cr', amount_paise: 100000 }
        ]
      });
    });

    expect(balancedVoucher.id).toBe('vch_test_001');
    expect(balancedVoucher.total_paise).toBe(100000);
    expect(balancedVoucher.entries.length).toBe(2);

    // Unbalanced voucher must be rejected inside transaction
    expect(() => {
      runInCompanyTransaction((txDb) => {
        executeNamedQuery(txDb, 'voucher:insert', {
          voucher: {
            id: 'vch_test_fail',
            voucher_type_id: 'vchtype_rcpt',
            voucher_type: 'Receipt',
            voucher_number: 'RCPT/FAIL',
            date: '2024-11-02',
            subtotal_paise: 100000,
            cgst_paise: 0,
            sgst_paise: 0,
            igst_paise: 0,
            round_off_paise: 0,
            total_paise: 100000,
            is_interstate: 0,
            is_cancelled: 0
          },
          entries: [
            { id: 've_f1', entry_index: 0, ledger_id: 'led_test_hdfc', type: 'Dr', amount_paise: 100000 },
            { id: 've_f2', entry_index: 1, ledger_id: 'led_test_cap', type: 'Cr', amount_paise: 99999 } // 1 paisa diff!
          ]
        });
      });
    }).toThrow(/Double-entry balance check failed/);
  });
});
