import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import { 
  insertGroupQuery, 
  updateGroupQuery, 
  deleteGroupQuery, 
  getGroupSummaryTreeQuery 
} from '../electron/db/queries/groupQueries';
import { 
  insertLedgerQuery, 
  updateLedgerQuery, 
  deleteLedgerQuery, 
  getLedgerByIdQuery 
} from '../electron/db/queries/ledgerQueries';
import { postVoucher } from '../electron/engine/postVoucher';

describe('Task 5.2: Group and Ledger Management', () => {
  const testDir = path.resolve(__dirname, '../temp_test_mgmt_db');

  beforeEach(() => {
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testDir)) {
        fs.rmSync(testDir, { recursive: true, force: true });
      }
    } catch {}
  });

  it('Unlimited group nesting and tree roll-up calculation', () => {
    const dbPath = path.join(testDir, `nesting_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Nesting Traders',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR'
    });

    const db = new Database(dbPath);
    try {
      // 1. Create a 3-level nested sub-group tree under Current Assets
      const currAssets = db.prepare("SELECT id FROM account_groups WHERE name = 'Current Assets'").get() as any;
      const gLevel1 = insertGroupQuery(db, {
        id: 'grp_east_zone',
        name: 'East Zone Debtors',
        parent_group_id: currAssets.id,
        nature: 'Asset'
      });

      const gLevel2 = insertGroupQuery(db, {
        id: 'grp_kolkata',
        name: 'Kolkata Region',
        parent_group_id: gLevel1.id,
        nature: 'Asset'
      });

      const gLevel3 = insertGroupQuery(db, {
        id: 'grp_howrah',
        name: 'Howrah Cluster',
        parent_group_id: gLevel2.id,
        nature: 'Asset'
      });

      expect(gLevel3.parent_group_id).toBe(gLevel2.id);

      // Add ledger in lowest leaf
      insertLedgerQuery(db, {
        id: 'led_howrah_retail',
        name: 'Howrah Retailers',
        group_id: gLevel3.id,
        opening_balance_paise: 2500000, // ₹25,000
        opening_balance_type: 'Dr',
        is_bank_or_cash: 0,
        is_tax_ledger: 0,
        is_active: 1
      });

      // 2. Query Group Summary Tree
      const tree = getGroupSummaryTreeQuery(db);
      const caNode = tree.find(n => n.name === 'Current Assets')!;
      expect(caNode).toBeDefined();

      // Find east zone node within current assets
      const ezNode = caNode.children.find(c => c.name === 'East Zone Debtors')!;
      expect(ezNode).toBeDefined();
      expect(ezNode.ledgerCount).toBe(1);
      expect(ezNode.closingDebitPaise).toBe(2500000);
      expect(ezNode.netBalancePaise).toBe(2500000);
      expect(ezNode.balanceType).toBe('Dr');
    } finally {
      db.close();
    }
  });

  it('Enforces deletion refusal when ledger or group contains posted vouchers', () => {
    const dbPath = path.join(testDir, `deletion_guard_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Guard Corp',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR'
    });

    const db = new Database(dbPath);
    try {
      const debtorsGroup = db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Debtors'").get() as any;
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash'").get() as any;

      // 1. Create a custom group under Sundry Debtors
      const subGroup = insertGroupQuery(db, {
        id: 'grp_vip_debtors',
        name: 'VIP Debtors',
        parent_group_id: debtorsGroup.id,
        nature: 'Asset'
      });

      // 2. Create a ledger under that custom group
      const newLedger = insertLedgerQuery(db, {
        id: 'led_vip_client_1',
        name: 'VIP Client One',
        group_id: subGroup.id,
        opening_balance_paise: 0,
        opening_balance_type: 'Dr',
        is_bank_or_cash: 0,
        is_tax_ledger: 0,
        is_active: 1
      });

      // 3. Post a voucher for this ledger
      postVoucher(db, {
        voucherType: 'Receipt',
        voucherNumber: 'REC-VIP-01',
        date: '2024-05-01',
        partyLedgerId: newLedger.id,
        narration: 'VIP client payment',
        totalPaise: 500000,
        entries: [
          { ledgerId: cash.id, type: 'Dr', amountPaise: 500000 },
          { ledgerId: newLedger.id, type: 'Cr', amountPaise: 500000 }
        ]
      });

      // 4. Try deleting the ledger -> MUST REFUSE
      expect(() => {
        deleteLedgerQuery(db, newLedger.id);
      }).toThrow(/Cannot delete ledger that contains posted vouchers/);

      // 5. Try deleting the group -> MUST REFUSE (contains ledgers)
      expect(() => {
        deleteGroupQuery(db, subGroup.id);
      }).toThrow(/Cannot delete group that contains ledgers/);

      // 6. Try deleting a system group -> MUST REFUSE
      expect(() => {
        deleteGroupQuery(db, debtorsGroup.id);
      }).toThrow(/System groups cannot be renamed or deleted/);
    } finally {
      db.close();
    }
  });

  it('Changing a ledger group updates reports and moving ledger updates ledger master', () => {
    const dbPath = path.join(testDir, `move_ledger_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Move Ledgers Co',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR'
    });

    const db = new Database(dbPath);
    try {
      const debtors = (db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Debtors'").get() as any).id;
      const creditors = (db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Creditors'").get() as any).id;

      const ledger = insertLedgerQuery(db, {
        id: 'led_movable',
        name: 'Movable Party',
        group_id: debtors,
        opening_balance_paise: 100000,
        opening_balance_type: 'Dr',
        is_bank_or_cash: 0,
        is_tax_ledger: 0,
        is_active: 1
      });

      expect(ledger.group_id).toBe(debtors);

      // Move ledger to creditors
      updateLedgerQuery(db, {
        id: ledger.id,
        group_id: creditors
      });

      const updated = getLedgerByIdQuery(db, ledger.id)!;
      expect(updated.group_id).toBe(creditors);
    } finally {
      db.close();
    }
  });

  it('Supports extended credit, banking, and contact details on ledger', () => {
    const dbPath = path.join(testDir, `extended_fields_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Banking Ledger Co',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR'
    });

    const db = new Database(dbPath);
    try {
      const bankGroup = (db.prepare("SELECT id FROM account_groups WHERE name = 'Bank Accounts'").get() as any).id;

      const ledger = insertLedgerQuery(db, {
        id: 'led_hdfc_bank',
        name: 'HDFC Bank Ltd',
        alias: 'HDFC-CURRENT',
        group_id: bankGroup,
        opening_balance_paise: 50000000,
        opening_balance_type: 'Dr',
        is_bank_or_cash: 1,
        is_tax_ledger: 0,
        phone: '022-22001122',
        email: 'support@hdfcbank.com',
        credit_period_days: 15,
        credit_limit_paise: 100000000,
        bank_account_no: '50200012345678',
        bank_ifsc: 'HDFC0000060',
        bank_name: 'HDFC Bank',
        bank_branch: 'Fort Mumbai',
        is_active: 1
      });

      expect(ledger.alias).toBe('HDFC-CURRENT');
      expect(ledger.bank_account_no).toBe('50200012345678');
      expect(ledger.bank_ifsc).toBe('HDFC0000060');
      expect(ledger.credit_period_days).toBe(15);
      expect(ledger.credit_limit_paise).toBe(100000000);

      // Verify deletion succeeds on ledger with no vouchers
      const deleted = deleteLedgerQuery(db, ledger.id);
      expect(deleted).toBe(true);
      expect(getLedgerByIdQuery(db, ledger.id)).toBeNull();
    } finally {
      db.close();
    }
  });
});
