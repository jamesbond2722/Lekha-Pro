import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase, insertLedgerQuery } from '../electron/db/queries';
import {
  applyLedgerRenames,
  planLedgerRenames,
  planUnusedLedgers,
  removeUnusedLedgers,
  splitBracketedName
} from '../electron/db/queries/ledgerCleanupQueries';
import { postVoucher } from '../electron/engine/postVoucher';

const testDir = path.resolve(__dirname, '../temp_test_cleanup');
const templatesDir = path.resolve(__dirname, '../electron/templates');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
const filePath = path.join(testDir, 'cleanup.lekha');

let db: Database.Database;

function groupId(name: string): string {
  const row = db.prepare('SELECT id FROM account_groups WHERE name = ?').get(name) as
    | { id: string }
    | undefined;
  if (!row) throw new Error(`group ${name} missing`);
  return row.id;
}

function ledgerId(name: string): string {
  const row = db.prepare('SELECT id FROM ledgers WHERE name = ?').get(name) as
    | { id: string }
    | undefined;
  if (!row) throw new Error(`ledger ${name} missing`);
  return row.id;
}

function addLedger(id: string, name: string, group: string, openingPaise = 0) {
  return insertLedgerQuery(db, {
    id,
    name,
    group_id: groupId(group),
    opening_balance_paise: openingPaise,
    opening_balance_type: 'Dr',
    is_active: 1
  } as any);
}

beforeAll(() => {
  if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  fs.mkdirSync(testDir, { recursive: true });
  seedCompanyDatabase({
    filePath,
    companyName: 'Cleanup Traders',
    state: 'Maharashtra',
    stateCode: '27',
    financialYearStart: '2025-04-01',
    financialYearEnd: '2026-03-31',
    booksBeginningFrom: '2025-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    proprietorName: 'Ramesh Patel',
    templatesDir,
    migrationsDir
  });
  db = new Database(filePath);
  db.pragma('foreign_keys = ON');
});

afterAll(() => {
  try {
    db.close();
    fs.rmSync(testDir, { recursive: true, force: true });
  } catch {
    // Windows may still hold a WAL file; the result is unaffected.
  }
});

describe('Moving a bracketed code out of a ledger name', () => {
  it('reads the plain name and the code', () => {
    expect(splitBracketedName('TDS on Contractors (194C)')).toEqual({
      plain: 'TDS on Contractors',
      detail: '194C'
    });
    expect(splitBracketedName('Sales [GST 18%]')).toEqual({ plain: 'Sales', detail: 'GST 18%' });
    expect(splitBracketedName('Sales')).toBeNull();
    expect(splitBracketedName('(194C)')).toBeNull();
  });

  it('renames a ledger, keeps its balance and writes the change history', () => {
    addLedger('led_tds_194c', 'TDS on Contractors (194C)', 'Indirect Expenses', 50000);

    const plan = planLedgerRenames(db);
    const planned = plan.renames.find((rename) => rename.id === 'led_tds_194c');
    expect(planned).toEqual({
      id: 'led_tds_194c',
      from: 'TDS on Contractors (194C)',
      to: 'TDS on Contractors',
      alias: '194C'
    });

    const result = applyLedgerRenames(db, ['led_tds_194c']);
    expect(result.renamed).toBe(1);

    const row = db.prepare('SELECT name, alias, opening_balance_paise FROM ledgers WHERE id = ?').get(
      'led_tds_194c'
    ) as any;
    expect(row.name).toBe('TDS on Contractors');
    expect(row.alias).toBe('194C');
    expect(row.opening_balance_paise).toBe(50000);

    const audit = db
      .prepare("SELECT * FROM audit_edit_log WHERE entity_id = ? AND action = 'ALTER' ORDER BY created_at DESC")
      .get('led_tds_194c') as any;
    expect(audit).toBeDefined();
    expect(String(audit.reason)).toContain('TDS on Contractors');
  });

  it('leaves a bracketed name alone when the plain name is already used', () => {
    addLedger('led_sales_interstate', 'Sales (Interstate)', 'Sales Accounts');

    const plan = planLedgerRenames(db);
    expect(plan.renames.some((rename) => rename.id === 'led_sales_interstate')).toBe(false);
    expect(plan.skipped.some((skip) => skip.name === 'Sales (Interstate)')).toBe(true);
  });
});

describe('Finding ledgers that were never used', () => {
  it('does not offer the working chart of the company', () => {
    const unused = planUnusedLedgers(db, templatesDir).map((ledger) => ledger.name);

    expect(unused).not.toContain('Sales');
    expect(unused).not.toContain('Purchases');
    expect(unused).not.toContain('Cash');
    expect(unused).not.toContain('Ramesh Patel Capital A/c');
  });

  it('offers an extra ledger from an older chart', () => {
    addLedger('led_old_cess', 'Cess on Sales', 'Duties & Taxes');
    addLedger('led_old_expense', 'Old Bank Charges', 'Indirect Expenses');

    const unused = planUnusedLedgers(db, templatesDir);

    // A tax ledger stays protected even when it is unused.
    expect(unused.some((ledger) => ledger.id === 'led_old_cess')).toBe(false);
    expect(unused.map((ledger) => ledger.id)).toContain('led_old_expense');
  });

  it('removes the chosen ledger and writes the change history', () => {
    const result = removeUnusedLedgers(db, ['led_old_expense'], templatesDir);

    expect(result.removed).toBe(1);
    expect(db.prepare('SELECT id FROM ledgers WHERE id = ?').get('led_old_expense')).toBeUndefined();

    const audit = db
      .prepare("SELECT * FROM audit_edit_log WHERE entity_id = ? AND action = 'DELETE'")
      .get('led_old_expense') as any;
    expect(audit).toBeDefined();
  });

  it('never removes a ledger as soon as a voucher uses it', () => {
    addLedger('led_used_expense', 'Shop Repairs', 'Indirect Expenses');
    const voucherType = db
      .prepare("SELECT id, name FROM voucher_types WHERE name LIKE '%Journal%' OR category = 'Journal' LIMIT 1")
      .get() as { id: string; name: string } | undefined;
    if (!voucherType) throw new Error('no journal voucher type in the seeded company');

    const posted = postVoucher(db, {
      voucherTypeId: voucherType.id,
      voucherType: voucherType.name,
      date: '2025-06-10',
      entries: [
        { ledgerId: 'led_used_expense', type: 'Dr', amountPaise: 10000 },
        { ledgerId: ledgerId('Cash'), type: 'Cr', amountPaise: 10000 }
      ]
    });
    expect(posted.success).toBe(true);

    const unused = planUnusedLedgers(db, templatesDir).map((ledger) => ledger.id);
    expect(unused).not.toContain('led_used_expense');

    const result = removeUnusedLedgers(db, ['led_used_expense'], templatesDir);
    expect(result.removed).toBe(0);
    expect(result.skipped.length).toBe(1);
    expect(db.prepare('SELECT id FROM ledgers WHERE id = ?').get('led_used_expense')).toBeDefined();
  });
});
