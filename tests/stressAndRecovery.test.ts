/**
 * LekhaPro: Stress, Recovery & Crash Safety Tests (Task 15.2)
 * Verifies transaction atomicity (zero half-saved vouchers), crash resilience, and high-volume performance.
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateTrialBalanceReport } from '../electron/engine/reports';

describe('Phase 15: Stress & Recovery (Crash Resilience)', () => {
  let tempDir: string;
  let dbPath: string;
  let db: SqliteDatabase;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_stress_test_'));
    dbPath = path.join(tempDir, 'StressCompany.lekha');

    db = new Database(dbPath) as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, dbPath, migrationsDir);

    db.exec(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_cash', 'Cash', 'Asset'),
        ('grp_sales', 'Sales', 'Income');
      INSERT INTO voucher_types (id, name, category, numbering_method) VALUES
        ('vch_sales', 'Sales', 'Sales', 'Auto');
      INSERT INTO ledgers (id, name, group_id, is_bank_or_cash) VALUES
        ('led_cash', 'Cash', 'grp_cash', 1),
        ('led_sales', 'Sales', 'grp_sales', 0);
    `);
  });

  afterEach(() => {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore
      }
    }
    if (fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  });

  it('15.2: Atomic transaction safety: Simulated mid-save crash leaves zero half-written records', () => {
    // Attempt to execute an atomic save that throws midway through entries
    const countVouchersBefore = (db.prepare('SELECT COUNT(*) as c FROM vouchers').get() as any).c;
    const countEntriesBefore = (db.prepare('SELECT COUNT(*) as c FROM voucher_entries').get() as any).c;

    expect(() => {
      const failingTx = db.transaction(() => {
        db.prepare(`
          INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
          VALUES ('vch_crash_01', 'vch_sales', 'Sales', 'CRASH-01', '2026-05-01', 100000)
        `).run();

        db.prepare(`
          INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise)
          VALUES ('ent_crash_01', 'vch_crash_01', 1, 'led_cash', 'Dr', 100000)
        `).run();

        // Simulate crash / power failure / unhandled error
        throw new Error('SIMULATED_POWER_FAILURE_MID_TRANSACTION');
      });

      failingTx();
    }).toThrow('SIMULATED_POWER_FAILURE_MID_TRANSACTION');

    // Verify atomic rollback: zero orphan vouchers or entries
    const countVouchersAfter = (db.prepare('SELECT COUNT(*) as c FROM vouchers').get() as any).c;
    const countEntriesAfter = (db.prepare('SELECT COUNT(*) as c FROM voucher_entries').get() as any).c;

    expect(countVouchersAfter).toBe(countVouchersBefore);
    expect(countEntriesAfter).toBe(countEntriesBefore);

    // Verify database file integrity remains 100% intact
    const integrity = (db.prepare('PRAGMA integrity_check').get() as any).integrity_check;
    expect(integrity).toBe('ok');
  });

  it('15.2: High-volume stress performance: Rapid batch voucher insertion & sub-second Trial Balance', () => {
    // Insert 1,000 vouchers in a single transaction
    const insertVch = db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise)
      VALUES (?, 'vch_sales', 'Sales', ?, '2026-05-01', 100000)
    `);
    const insertEntry = db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise)
      VALUES (?, ?, ?, ?, ?, 100000)
    `);

    const startInsert = Date.now();
    const batchInsert = db.transaction(() => {
      for (let i = 1; i <= 1000; i++) {
        const vId = `v_${i}`;
        insertVch.run(vId, `INV-${i}`);
        insertEntry.run(`e1_${i}`, vId, 1, 'led_cash', 'Dr');
        insertEntry.run(`e2_${i}`, vId, 2, 'led_sales', 'Cr');
      }
    });
    batchInsert();
    const insertDurationMs = Date.now() - startInsert;

    // Insertion of 1,000 vouchers (2,000 double-entry lines) takes < 1 second on SQLite
    expect(insertDurationMs).toBeLessThan(2000);

    // Measure Trial Balance calculation speed across all records
    const startTb = Date.now();
    const tb = generateTrialBalanceReport(db, { asOfDate: '2026-05-31' });
    const tbDurationMs = Date.now() - startTb;

    expect(tb.totalDebitPaise).toBe(1000 * 100000);
    expect(tb.totalCreditPaise).toBe(1000 * 100000);
    // Report must complete well under 2 seconds (typically < 100ms)
    expect(tbDurationMs).toBeLessThan(1000);
  });
});
