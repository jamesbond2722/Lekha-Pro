import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { openCompanyDatabase, closeCompanyDatabase } from '../electron/db/dbManager';
import { deleteLedgerQuery } from '../electron/db/queries/ledgerQueries';
import { deleteGroupQuery } from '../electron/db/queries/groupQueries';
import { deleteStockItemQuery } from '../electron/db/queries/stockQueries';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { generateDayBookReport } from '../electron/engine/reports/dayBookReport';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { generateIcaiBalanceSheetReport } from '../electron/engine/reports/icaiReports';
import { generateIcaiProfitAndLossReport } from '../electron/engine/reports/icaiPnlReport';
import { runAutoBackupCycle, listBackupsInDirectory } from '../electron/engine/backup/autoBackupEngine';
import { resolveAdjacentVoucher } from '../src/components/vouchers/voucherFlipHelper';
import type { Voucher } from '../src/types';

let TEST_DIR = '';
const TEMPLATES_DIR = path.resolve(__dirname, '../electron/templates');
const MIGRATIONS_DIR = path.resolve(__dirname, '../electron/migrations');

function seedFreshCompany(filePath: string) {
  seedCompanyDatabase({
    filePath,
    companyName: 'Phase 7 Hardening Co',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2026-04-01',
    financialYearEnd: '2027-03-31',
    booksBeginningFrom: '2026-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    templatesDir: TEMPLATES_DIR,
    migrationsDir: MIGRATIONS_DIR
  } as any);
  return new Database(filePath);
}

describe('Phase 7: Feature Hardening, 50k Voucher Scale, Exit Auto-Backup & WAL Hygiene', () => {
  beforeEach(() => {
    TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-phase7-'));
  });

  afterEach(() => {
    closeCompanyDatabase();
    if (TEST_DIR) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });

  it('benchmarks 50,000 vouchers (100,000 entries): TB < 250ms, Day Book < 150ms, and zero imbalance', { timeout: 30_000 }, () => {
    const dbPath = path.join(TEST_DIR, 'scale50k.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
      const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as { id: string };
      const vtSales = db.prepare("SELECT id FROM voucher_types WHERE name = 'Sales' LIMIT 1").get() as { id: string };
      expect(cash?.id).toBeTruthy();
      expect(sales?.id).toBeTruthy();
      expect(vtSales?.id).toBeTruthy();

      const insVoucher = db.prepare(`
        INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, narration, is_cancelled, is_optional, created_at, updated_at)
        VALUES (?, ?, 'Sales', ?, ?, 10000, 'Bulk sale', 0, 0, datetime('now'), datetime('now'))
      `);
      const insEntry = db.prepare(`
        INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date)
        VALUES (?, ?, ?, ?, ?, 10000, ?)
      `);

      const seedTx = db.transaction(() => {
        for (let i = 1; i <= 50_000; i++) {
          const day = String((i % 28) + 1).padStart(2, '0');
          const month = String((i % 12) >= 3 ? (i % 12) + 1 : (i % 12) + 4).padStart(2, '0');
          const year = Number(month) >= 4 ? '2026' : '2027';
          const date = i <= 50 ? '2026-06-15' : `${year}-${month}-${day}`;
          const vId = `v_${i}`;
          insVoucher.run(vId, vtSales.id, `INV-${i}`, date);
          insEntry.run(`e1_${i}`, vId, 0, cash.id, 'Dr', date);
          insEntry.run(`e2_${i}`, vId, 1, sales.id, 'Cr', date);
        }
      });
      seedTx();

      const tbStart = performance.now();
      const tb = generateTrialBalanceReport(db as any, { fromDate: '2026-04-01', toDate: '2027-03-31' });
      const tbElapsed = performance.now() - tbStart;

      expect(tb.totalClosingDrPaise).toBe(tb.totalClosingCrPaise);
      expect(tb.totalDebitPaise).toBe(50_000 * 10_000);
      expect(tbElapsed).toBeLessThan(250);

      const dbStart = performance.now();
      const dayBook = generateDayBookReport(db as any, {
        fromDate: '2026-06-15',
        toDate: '2026-06-15',
        limit: 100
      });
      const dbElapsed = performance.now() - dbStart;

      expect(dayBook.items.length).toBeGreaterThan(0);
      expect(dayBook.items.length).toBeLessThanOrEqual(100);
      expect(dbElapsed).toBeLessThan(150);
    } finally {
      db.close();
    }
  });

  it('enforces safe deletion guards on used ledgers, system/non-empty groups, and used stock items', () => {
    const dbPath = path.join(TEST_DIR, 'guards.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const cash = db.prepare('SELECT id, group_id, is_reserved FROM ledgers WHERE is_reserved = 1 LIMIT 1').get() as any;
      expect(() => deleteLedgerQuery(db as any, cash.id)).toThrow(/Reserved system ledger/i);

      const vtReceipt = db.prepare("SELECT id FROM voucher_types WHERE name = 'Receipt' LIMIT 1").get() as { id: string };
      const partyId = 'led_party_used';
      const debtorGrp = db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Debtors' LIMIT 1").get() as { id: string };
      db.prepare(`
        INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active)
        VALUES (?, 'Active Customer', ?, 0, 'Dr', 1)
      `).run(partyId, debtorGrp.id);
      db.prepare(`
        INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled, created_at, updated_at)
        VALUES ('v_guard', ?, 'Receipt', 'G-1', '2026-04-10', 5000, 0, datetime('now'), datetime('now'))
      `).run(vtReceipt.id);
      db.prepare(`
        INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date)
        VALUES ('ve_guard_1', 'v_guard', 0, ?, 'Dr', 5000, '2026-04-10')
      `).run(cash.id);
      db.prepare(`
        INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date)
        VALUES ('ve_guard_2', 'v_guard', 1, ?, 'Cr', 5000, '2026-04-10')
      `).run(partyId);

      expect(() => deleteLedgerQuery(db as any, partyId)).toThrow(/posted vouchers/i);
      expect(() => deleteGroupQuery(db as any, debtorGrp.id)).toThrow(/System groups cannot be deleted/i);

      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, is_system) VALUES ('grp_custom', 'VIP Debtors', ?, 'Asset', 0)`).run(debtorGrp.id);
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active) VALUES ('led_vip', 'VIP Co', 'grp_custom', 0, 'Dr', 1)`).run();
      expect(() => deleteGroupQuery(db as any, 'grp_custom')).toThrow(/contains ledgers/i);

      const unitRow = db.prepare('SELECT id FROM units LIMIT 1').get() as { id: string };
      const godownRow = db.prepare('SELECT id FROM godowns LIMIT 1').get() as { id: string } | undefined;
      db.prepare(`
        INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, is_active)
        VALUES ('item_used', 'Steel Rod', ?, '7214', 18, 1)
      `).run(unitRow.id);
      db.prepare(`
        INSERT INTO stock_movements (id, voucher_id, voucher_entry_index, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise)
        VALUES ('sm_1', 'v_guard', 0, 'item_used', ?, 'IN', 1000, 10000, 10000)
      `).run(godownRow?.id || null);
      expect(() => deleteStockItemQuery(db as any, 'item_used')).toThrow(/transaction movement/i);
    } finally {
      db.close();
    }
  });

  it('maintains ICAI vs Tally T-format Balance Sheet and P&L exact-paise parity', () => {
    const dbPath = path.join(TEST_DIR, 'parity.lekha');
    const db = seedFreshCompany(dbPath);
    try {
      const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
      const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Sales%' LIMIT 1").get() as { id: string };
      const purchase = db.prepare("SELECT id FROM ledgers WHERE name LIKE '%Purchase%' LIMIT 1").get() as { id: string };
      const vtPur = db.prepare("SELECT id FROM voucher_types WHERE name = 'Purchase' LIMIT 1").get() as { id: string };
      const vtSale = db.prepare("SELECT id FROM voucher_types WHERE name = 'Sales' LIMIT 1").get() as { id: string };

      db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled, is_optional, created_at, updated_at) VALUES ('v_p', ?, 'Purchase', 'PUR-1', '2026-04-05', 40000, 0, 0, datetime('now'), datetime('now'))`).run(vtPur.id);
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES ('vp1', 'v_p', 0, ?, 'Dr', 40000, '2026-04-05')`).run(purchase.id);
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES ('vp2', 'v_p', 1, ?, 'Cr', 40000, '2026-04-05')`).run(cash.id);

      db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled, is_optional, created_at, updated_at) VALUES ('v_s', ?, 'Sales', 'INV-1', '2026-04-06', 75000, 0, 0, datetime('now'), datetime('now'))`).run(vtSale.id);
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES ('vs1', 'v_s', 0, ?, 'Dr', 75000, '2026-04-06')`).run(cash.id);
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES ('vs2', 'v_s', 1, ?, 'Cr', 75000, '2026-04-06')`).run(sales.id);

      const filter = { fromDate: '2026-04-01', toDate: '2027-03-31' };
      const pnlT = generateProfitAndLossReport(db as any, filter);
      const pnlIcai = generateIcaiProfitAndLossReport(db as any, filter);
      const bsT = generateBalanceSheetReport(db as any, filter);
      const bsIcai = generateIcaiBalanceSheetReport(db as any, filter);

      expect(pnlIcai.netProfitPaise).toBe(pnlT.netProfitPaise);
      expect(pnlT.netProfitPaise).toBe(35000);
      expect(bsT.isBalanced).toBe(true);
      expect(bsIcai.isBalanced).toBe(true);
      expect(bsIcai.totalAssetsPaise).toBe(bsT.assets.totalAssetsPaise);
      expect(bsIcai.totalEquityAndLiabilitiesPaise).toBe(bsT.liabilities.totalLiabilitiesPaise);
    } finally {
      db.close();
    }
  });

  it('resolves PgUp/PgDn adjacent vouchers in chronological order, skipping cancelled entries', () => {
    const sample: Voucher[] = [
      { id: '1', voucherNumber: 'INV-1', voucherType: 'Sales', date: '2026-04-01', entries: [], totalAmountPaise: 100 } as Voucher,
      { id: '2', voucherNumber: 'INV-2', voucherType: 'Sales', date: '2026-04-02', isCancelled: true, entries: [], totalAmountPaise: 100 } as Voucher,
      { id: '3', voucherNumber: 'PMT-1', voucherType: 'Payment', date: '2026-04-03', entries: [], totalAmountPaise: 100 } as Voucher,
      { id: '4', voucherNumber: 'INV-3', voucherType: 'Sales', date: '2026-04-04', entries: [], totalAmountPaise: 100 } as Voucher
    ];

    const fromBlankPrev = resolveAdjacentVoucher(sample, 'Sales', undefined, 'prev');
    expect(fromBlankPrev.kind === 'voucher' && fromBlankPrev.voucher.id).toBe('4');

    const walkBack = resolveAdjacentVoucher(sample, 'Sales', '4', 'prev');
    expect(walkBack.kind === 'voucher' && walkBack.voucher.id).toBe('1');

    const atOldestPrev = resolveAdjacentVoucher(sample, 'Sales', '1', 'prev');
    expect(atOldestPrev).toEqual({ kind: 'none' });

    const walkForward = resolveAdjacentVoucher(sample, 'Sales', '1', 'next');
    expect(walkForward.kind === 'voucher' && walkForward.voucher.id).toBe('4');

    const pastLatestNext = resolveAdjacentVoucher(sample, 'Sales', '4', 'next');
    expect(pastLatestNext).toEqual({ kind: 'new' });
  });

  it('rotates auto-backups on exit and truncates SQLite WAL cleanly on closeCompanyDatabase', async () => {
    const dbPath = path.join(TEST_DIR, 'wal_backup.lekha');
    const backupDir = path.join(TEST_DIR, 'backups');
    seedFreshCompany(dbPath).close();

    const openRes = openCompanyDatabase(dbPath, MIGRATIONS_DIR);
    expect(openRes.success).toBe(true);

    const { getCompanyDb } = await import('../electron/db/dbManager');
    const db = getCompanyDb();
    const vtJnl = db.prepare("SELECT id FROM voucher_types WHERE name = 'Journal' LIMIT 1").get() as { id: string };
    db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_cancelled, created_at, updated_at) VALUES ('v_wal', ?, 'Journal', 'W-1', '2026-04-12', 1000, 0, datetime('now'), datetime('now'))`).run(vtJnl.id);

    for (let i = 0; i < 3; i++) {
      await runAutoBackupCycle(db, dbPath, {
        enabled: true,
        destinationDir: backupDir,
        intervalMinutes: 0,
        maxBackupsToRetain: 2
      });
    }

    const backups = listBackupsInDirectory(backupDir);
    expect(backups.length).toBeLessThanOrEqual(2);
    expect(backups.length).toBeGreaterThanOrEqual(1);

    closeCompanyDatabase();
    const walPath = `${dbPath}-wal`;
    const walSize = fs.existsSync(walPath) ? fs.statSync(walPath).size : 0;
    expect(walSize).toBe(0);
  });
});
