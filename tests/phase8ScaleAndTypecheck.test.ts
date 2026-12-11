import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { resolveDbWorkerPath } from '../electron/workers/workerBridge';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { generateRatioAndCashFlowReport } from '../electron/engine/reports/ratioAndCashFlowEngine';
import { executeReport } from '../electron/engine/reports/reportExecutionEngine';
import { postVoucher } from '../electron/engine/postVoucher';
import type { SqliteDatabase } from '../electron/db/types';

const tempDir = path.resolve(__dirname, '../temp_test_phase8');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');
const templatesDir = path.resolve(__dirname, '../electron/templates');
let db: SqliteDatabase;

describe('Phase 8: Scale Performance, Compiled Worker & Backend Type Safety', () => {
  beforeAll(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.mkdirSync(tempDir, { recursive: true });
    const dbPath = path.join(tempDir, 'phase8.db');
    seedCompanyDatabase({
      filePath: dbPath,
      migrationsDir,
      templatesDir,
      companyName: 'Scale Co',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_I',
      gstScheme: 'UNREGISTERED',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      booksBeginningFrom: '2024-04-01',
      state: 'Karnataka',
      stateCode: '29',
      gstRegistered: false
    });
    db = new Database(dbPath) as unknown as SqliteDatabase;
    const sales = db.prepare("SELECT id FROM ledgers WHERE name LIKE 'Sales%' LIMIT 1").get() as { id: string };
    const cash = db.prepare("SELECT id FROM ledgers WHERE name = 'Cash' LIMIT 1").get() as { id: string };
    postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-06-15',
      totalPaise: 250000,
      entries: [
        { ledgerId: cash.id, type: 'Dr', amountPaise: 250000 },
        { ledgerId: sales.id, type: 'Cr', amountPaise: 250000 }
      ]
    });
  });

  afterAll(() => {
    db?.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('H1: resolves compiled dist-electron/dbWorker.cjs after build-electron', () => {
    const resolved = resolveDbWorkerPath();
    expect(resolved.endsWith('dbWorker.cjs')).toBe(true);
    expect(fs.existsSync(resolved)).toBe(true);
  });

  it('H1: generateRatioAndCashFlowReport reuses precomputed P&L and matches Balance Sheet', () => {
    const pnl = generateProfitAndLossReport(db, { toDate: '2025-03-31' });
    const bs = generateBalanceSheetReport(db, { toDate: '2025-03-31' }, pnl);
    const ratio = generateRatioAndCashFlowReport(db, { toDate: '2025-03-31' });

    expect(ratio.salesTotalPaise).toBe(pnl.salesTotalPaise);
    expect(ratio.netProfitPaise).toBe(pnl.netProfitPaise);
    expect(ratio.cashAndBankPaise).toBe(bs.assets.cashInHandPaise + bs.assets.bankAccountsPaise);
    expect(ratio.totalInflowPaise).toBe(250000);
  });

  it('H2: reportExecutionEngine executes trial_balance, balance_sheet & stock_summary cleanly', () => {
    const tb = executeReport(db, 'trial_balance', { toDate: '2025-03-31' });
    const bs = executeReport(db, 'balance_sheet', { toDate: '2025-03-31' });
    const stk = executeReport(db, 'stock_summary', { toDate: '2025-03-31' });

    expect(tb.rows.length).toBeGreaterThan(0);
    expect(bs.rows.length).toBeGreaterThan(0);
    expect(Array.isArray(stk.rows)).toBe(true);
  });

  it('H3: keeps tests/ directory free of stale .db.bak_* leftovers', () => {
    const leftovers = fs.readdirSync(__dirname).filter((f) => f.includes('.db.bak_'));
    expect(leftovers).toEqual([]);
  });
});
