import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';

/**
 * The owner must be able to read the chart of accounts on day one. A new
 * company therefore starts with a short list of plain names — no brackets, no
 * abreviations the accountant has to decode — and the user adds what they need.
 */

const testDir = path.resolve(__dirname, '../temp_test_lean');

interface CompanyOptions {
  name: string;
  entityType: 'PROPRIETORSHIP' | 'PARTNERSHIP';
  gstScheme: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  businessType?: 'TRADING' | 'SERVICE';
}

function createCompany(opts: CompanyOptions): string {
  const filePath = path.join(testDir, `${opts.name.replace(/[^a-z0-9]/gi, '_')}.lekha`);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  seedCompanyDatabase({
    filePath,
    companyName: opts.name,
    state: 'Maharashtra',
    stateCode: '27',
    financialYearStart: '2024-04-01',
    financialYearEnd: '2025-03-31',
    booksBeginningFrom: '2024-04-01',
    entityType: opts.entityType,
    businessType: opts.businessType || 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: opts.gstScheme,
    proprietorName: 'Ramesh Patel',
    partners: [
      { name: 'Amit Shah', profitShareBp: 6000, agreedCapitalPaise: 0 },
      { name: 'Bhavin Patel', profitShareBp: 4000, agreedCapitalPaise: 0 }
    ]
  });

  return filePath;
}

function ledgerNames(filePath: string): string[] {
  const db = new Database(filePath, { readonly: true });
  const rows = db.prepare('SELECT name FROM ledgers ORDER BY name').all() as Array<{ name: string }>;
  db.close();
  return rows.map((r) => r.name);
}

describe('Lean starter chart of accounts', () => {
  beforeAll(() => {
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('gives a sole proprietor a short, readable list instead of seventy-nine ledgers', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Prop', entityType: 'PROPRIETORSHIP', gstScheme: 'REGULAR' }));

    expect(names.length).toBe(15);
    expect(names.length).toBeLessThanOrEqual(20);
  });

  it('names every starter ledger without brackets', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Names', entityType: 'PROPRIETORSHIP', gstScheme: 'REGULAR' }));

    for (const name of names) {
      expect(name).not.toMatch(/[()[\]]/);
    }
  });

  it('keeps the ledgers a day-one voucher needs', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Core', entityType: 'PROPRIETORSHIP', gstScheme: 'REGULAR' }));

    for (const required of ['Cash', 'Bank Account', 'Sales', 'Purchases', 'Sundry Debtors', 'Sundry Creditors', 'Ramesh Patel Capital A/c', 'Profit & Loss A/c']) {
      expect(names).toContain(required);
    }
  });

  it('leaves out GST tax ledgers when the business is not registered', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Unregistered', entityType: 'PROPRIETORSHIP', gstScheme: 'UNREGISTERED' }));

    expect(names.some((n) => n.includes('GST'))).toBe(false);
    expect(names).toContain('Sales');
  });

  it('leaves out purchase ledgers for a service business', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Service', entityType: 'PROPRIETORSHIP', gstScheme: 'REGULAR', businessType: 'SERVICE' }));

    expect(names).not.toContain('Purchases');
    expect(names).toContain('Sales');
  });

  it('gives a partnership its partner capital ledgers plus the same short list', () => {
    const names = ledgerNames(createCompany({ name: 'Lean Partners', entityType: 'PARTNERSHIP', gstScheme: 'REGULAR' }));

    expect(names).toContain('Amit Shah Capital A/c');
    expect(names).toContain('Bhavin Patel Drawings A/c');
    expect(names.length).toBeLessThanOrEqual(25);
    for (const name of names) {
      expect(name).not.toMatch(/[()[\]]/);
    }
  });
});
