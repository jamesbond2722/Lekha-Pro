/**
 * Phase 6B: Fixed Assets Read-Only Schedule, Dual Depreciation & Year-End Entry Tests
 * Covers Part G Section G7 worked integer-paise examples (4 through 12).
 * Rule: Strictly < 300 lines. Zero floating point for money.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as crypto from 'crypto';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { fetchFixedAssetSourceSnapshot } from '../electron/engine/fixedAssets/fixedAssetSource';
import { computeIncomeTaxScheduleFromSnapshot } from '../electron/engine/fixedAssets/itDepreciationEngine';
import { computeSingleBooksChargePaise } from '../electron/engine/fixedAssets/booksDepreciationEngine';
import {
  buildDepreciationSuggestion,
  postYearEndDepreciationEntry
} from '../electron/engine/yearEnd/depreciationSuggestionProvider';

function computeCoreBooksHash(db: SqliteDatabase): string {
  const tables = ['ledgers', 'vouchers', 'voucher_entries', 'ledger_fy_opening'];
  const hash = crypto.createHash('sha256');
  for (const t of tables) {
    const rows = db.prepare(`SELECT * FROM ${t} ORDER BY rowid ASC`).all();
    hash.update(t + ':' + JSON.stringify(rows));
  }
  return hash.digest('hex');
}

describe('Phase 6B: Fixed Assets Schedule & Year-End Depreciation (G7 Examples 4-12)', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p6b_'));
    dbPath = path.join(tempDir, 'DemoTraders.lekha');
    db = new Database(dbPath) as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT OR REPLACE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
      VALUES ('fy_2025_26', 'FY 2025-26', '2025-04-01', '2026-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default, fs_line_code, created_at)
      VALUES ('grp_fa_test', 'Fixed Assets', NULL, 'Asset', 0, 1, 'BS.A.NC.PPE', CURRENT_TIMESTAMP)
    `).run();
    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default, fs_line_code, created_at)
      VALUES ('grp_bank_test', 'Bank Accounts', NULL, 'Asset', 0, 1, 'BS.A.C.CASH', CURRENT_TIMESTAMP)
    `).run();

    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active, created_at, updated_at)
      VALUES ('led_bank', 'Current Bank A/c', 'grp_bank_test', 500000000, 'Dr', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();
    db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active, created_at, updated_at)
      VALUES ('led_machinery', 'Plant & Machinery', 'grp_fa_test', 100000000, 'Dr', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();
  });

  afterEach(() => {
    try {
      (db as any).close();
    } catch {}
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('G7-4: computes Income-Tax block depreciation with 180-day full/half rate in integer paise', () => {
    expect(
      postVoucher(db, {
        voucherType: 'Purchase',
        date: '2025-05-10',
        totalPaise: 20000000,
        entries: [
          { ledgerId: 'led_machinery', type: 'Dr', amountPaise: 20000000 },
          { ledgerId: 'led_bank', type: 'Cr', amountPaise: 20000000 }
        ]
      }).success
    ).toBe(true);

    expect(
      postVoucher(db, {
        voucherType: 'Purchase',
        date: '2025-12-15',
        totalPaise: 10000000,
        entries: [
          { ledgerId: 'led_machinery', type: 'Dr', amountPaise: 10000000 },
          { ledgerId: 'led_bank', type: 'Cr', amountPaise: 10000000 }
        ]
      }).success
    ).toBe(true);

    expect(
      postVoucher(db, {
        voucherType: 'Journal',
        date: '2025-08-01',
        totalPaise: 5000000,
        entries: [
          { ledgerId: 'led_bank', type: 'Dr', amountPaise: 5000000 },
          { ledgerId: 'led_machinery', type: 'Cr', amountPaise: 5000000 }
        ]
      }).success
    ).toBe(true);

    const snapshot = fetchFixedAssetSourceSnapshot(db, 'fy_2025_26');
    const itSched = computeIncomeTaxScheduleFromSnapshot(db, snapshot);
    const plantBlock = itSched.blocks.find((b) => b.blockCode === 'PLANT_15')!;

    expect(plantBlock.netFullBasePaise).toBe(115000000);
    expect(plantBlock.netHalfBasePaise).toBe(10000000);
    expect(plantBlock.depreciationFullPaise).toBe(17250000);
    expect(plantBlock.depreciationHalfPaise).toBe(750000);
    expect(plantBlock.totalDepreciationPaise).toBe(18000000);
    expect(plantBlock.closingWdvPaise).toBe(107000000);
  });

  it('G7-5: computes Books SLM depreciation pro-rata (182/365 days) rounded half-up once per asset', () => {
    const charge = computeSingleBooksChargePaise({
      costPaise: 12000000,
      residualBp: 500,
      method: 'SLM',
      rateBp: 2000,
      usefulLifeYears: 5,
      daysUsed: 182,
      daysInYear: 365
    });
    expect(charge).toBe(1136877);
  });

  it('G7-9 & G7-10: maintains read-only book table hash & auto-fetches Balance Sheet Fixed Assets with ₹0.00 diff', () => {
    const hashBefore = computeCoreBooksHash(db);
    const snapshot1 = fetchFixedAssetSourceSnapshot(db, 'fy_2025_26');
    const bs1 = generateBalanceSheetReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    const hashAfter = computeCoreBooksHash(db);

    expect(hashAfter).toBe(hashBefore);
    expect(snapshot1.scheduleNetTotalPaise).toBe(100000000);
    expect(snapshot1.scheduleNetTotalPaise).toBe(bs1.assets.fixedAssetsPaise);
    expect(snapshot1.reconciliationDiffPaise).toBe(0);

    postVoucher(db, {
      voucherType: 'Purchase',
      date: '2025-07-01',
      totalPaise: 10000000,
      entries: [
        { ledgerId: 'led_machinery', type: 'Dr', amountPaise: 10000000 },
        { ledgerId: 'led_bank', type: 'Cr', amountPaise: 10000000 }
      ]
    });

    const snapshot2 = fetchFixedAssetSourceSnapshot(db, 'fy_2025_26');
    const bs2 = generateBalanceSheetReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    expect(snapshot2.scheduleNetTotalPaise).toBe(110000000);
    expect(snapshot2.scheduleNetTotalPaise).toBe(bs2.assets.fixedAssetsPaise);
  });

  it('G7-8, G7-11 & G7-12: posts year-end depreciation once, blocks duplicate posts, updates P&L/BS, and allows re-post after cancel', () => {
    db.prepare(`
      INSERT INTO fixed_asset_ledger_map (ledger_id, it_block_code, it_block_name, it_rate_bp, is_depreciable, books_method, books_rate_bp, books_useful_life_years, books_residual_bp)
      VALUES ('led_machinery', 'PLANT_15', 'Plant & Machinery', 1500, 1, 'SLM', 1200, 0, 0)
    `).run();

    const { comparison } = buildDepreciationSuggestion(db, { fyId: 'fy_2025_26', preferredBasis: 'books' });
    expect(comparison.booksDepreciationPaise).toBe(12000000);
    expect(comparison.incomeTaxDepreciationPaise).toBe(15000000);
    expect(comparison.differencePaise).toBe(-3000000);

    const post1 = postYearEndDepreciationEntry(db, { fyId: 'fy_2025_26', basis: 'books' });
    expect(post1.success).toBe(true);
    expect(post1.voucherId).toBeTruthy();

    const post2 = postYearEndDepreciationEntry(db, { fyId: 'fy_2025_26', basis: 'books' });
    expect(post2.success).toBe(false);
    expect(post2.error).toContain('already posted');

    const pnl = generateProfitAndLossReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    const bs = generateBalanceSheetReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    expect((pnl as { depreciationPaise?: number }).depreciationPaise ?? pnl.indirectExpensesPaise).toBe(12000000);
    expect(bs.assets.fixedAssetsPaise).toBe(88000000);

    const cancelRes = cancelVoucher(db, post1.voucherId!, 'Reversing test depreciation entry', 'admin');
    expect(cancelRes.success).toBe(true);

    const post3 = postYearEndDepreciationEntry(db, { fyId: 'fy_2025_26', basis: 'books' });
    expect(post3.success).toBe(true);
  });
});
