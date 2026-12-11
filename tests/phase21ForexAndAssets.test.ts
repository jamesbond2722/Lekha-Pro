/**
 * LekhaPro: Phase 21 Engine Tests (Multi-Currency Vouchers & Fixed Assets Block Depreciation)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { executeDomainQuery } from '../electron/db/queries/domainQueryRouter';
import { computeIncomeTaxDepreciation, saveTaxAssetBlock } from '../electron/engine/tax/incomeTaxComputationEngine';

describe('Phase 21: Multi-Currency Vouchers & Fixed Assets Depreciation Register', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_debtors', 'Sundry Debtors', 'Asset'),
        ('grp_sales', 'Sales Accounts', 'Income');
    `).run();
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id) VALUES
        ('led_us_client', 'Global Export Corp', 'grp_debtors'),
        ('led_export_sales', 'Export Sales', 'grp_sales');
    `).run();
  });

  it('21.1: Stores multi-currency vouchers with exchange rates and summarizes forex entries', () => {
    executeDomainQuery(db, 'currency:setRate', { currencyId: 'curr_usd', date: '2026-05-15', ratePaise: 8500 });
    const currencies = executeDomainQuery(db, 'currency:list', { asOnDate: '2026-05-15' });
    const usd = currencies.find((c: any) => c.code === 'USD');
    expect(usd?.latestRatePaise).toBe(8500);

    const res = postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'EXP-001',
      date: '2026-05-15',
      partyLedgerId: 'led_us_client',
      currencyCode: 'USD',
      exchangeRatePaise: 8500,
      foreignTotalCents: 10000, // $100.00
      totalPaise: 850000, // Rs 8,500.00
      entries: [
        { ledgerId: 'led_us_client', type: 'Dr', amountPaise: 850000 },
        { ledgerId: 'led_export_sales', type: 'Cr', amountPaise: 850000 }
      ]
    });
    expect(res.success).toBe(true);

    const forexSummary = executeDomainQuery(db, 'currency:forexSummary');
    expect(forexSummary).toHaveLength(1);
    expect(forexSummary[0].currencyCode).toBe('USD');
    expect(forexSummary[0].exchangeRatePaise).toBe(8500);
    expect(forexSummary[0].foreignTotalCents).toBe(10000);
    expect(forexSummary[0].totalPaise).toBe(850000);
  });

  it('21.2: Computes IT Act Sec 33 / 32 block depreciation with >=180d full rate & <180d half rate', () => {
    saveTaxAssetBlock(db, {
      blockName: 'Computers & Software',
      depreciationRateBp: 4000,
      openingWdvPaise: 10000000, // Rs 1,00,000
      additionsMoreThan180DaysPaise: 0,
      additionsLessThan180DaysPaise: 5000000, // Rs 50,000 -> half rate 20% = Rs 10,000
      deletionsPaise: 0,
      fyId: 'fy_2026_27'
    });

    const dep = computeIncomeTaxDepreciation(db, 'fy_2026_27');
    expect(dep.blocks).toHaveLength(1);
    // 40% of 100,000 (40,000) + 20% of 50,000 (10,000) = Rs 50,000 (5000000 paise)
    expect(dep.totalAllowableDepreciationPaise).toBe(5000000);
    expect(dep.blocks[0].closingWdvPaise).toBe(10000000);
  });
});
