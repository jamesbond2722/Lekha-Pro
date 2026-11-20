/**
 * LekhaPro: High-Performance Database Benchmark Seeder
 * Generates synthetic transaction volume to verify performance thresholds.
 * Rule: Strictly < 300 lines.
 */

import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { runMigrations } from '../electron/db/migrationRunner';

export function seedBenchmarkDb(dbPath: string, voucherCount: number = 2000): void {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('temp_store = MEMORY');
  db.pragma('cache_size = -64000');

  const migrationsDir = path.resolve(__dirname, '../electron/migrations');
  runMigrations(db, dbPath, migrationsDir);

  const seedTx = db.transaction(() => {
    // 0. Seed Voucher Types
    db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method)
      VALUES ('vt_sales', 'Sales', 'Sales', 'Auto')
    `).run();

    // 1. Seed Groups & Ledgers
    db.prepare(`
      INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default)
      VALUES 
        ('grp_bench_capital', 'Bench Capital', 'Liability', 0, 1),
        ('grp_bench_bank', 'Bench Bank Accounts', 'Asset', 0, 1),
        ('grp_bench_debtors', 'Bench Debtors', 'Asset', 0, 1),
        ('grp_bench_sales', 'Bench Sales', 'Income', 1, 1),
        ('grp_bench_exp', 'Bench Expenses', 'Expense', 0, 1);
    `).run();

    const insertLedger = db.prepare(`
      INSERT OR IGNORE INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertLedger.run('led_bench_cap_1', 'Owner Capital', 'grp_bench_capital', 100000000, 'Cr');
    insertLedger.run('led_bench_bank_1', 'Main HDFC Bank', 'grp_bench_bank', 100000000, 'Dr');
    insertLedger.run('led_bench_sales_1', 'Standard GST Sales', 'grp_bench_sales', 0, 'Cr');
    insertLedger.run('led_bench_exp_1', 'Warehouse Rent', 'grp_bench_exp', 0, 'Dr');

    for (let c = 1; c <= 50; c++) {
      insertLedger.run(`led_bench_cust_${c}`, `Debtor Client #${c}`, 'grp_bench_debtors', 0, 'Dr');
    }

    // 2. Seed Units & Stock Items
    db.prepare(`
      INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places)
      VALUES ('u_bench_nos', 'Numbers', 'Nos', 'NUMBERS', 0)
    `).run();

    const insertItem = db.prepare(`
      INSERT OR IGNORE INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, gst_rate_bp, opening_qty_milli, opening_rate_paise, opening_value_paise)
      VALUES (?, ?, 'u_bench_nos', '8471', 18, 1800, 100000, 1000, 100000)
    `);

    for (let i = 1; i <= 20; i++) {
      insertItem.run(`item_bench_${i}`, `Product Item SKU-${i}`);
    }

    // 3. Insert Vouchers and Entries in Bulk
    const insertVch = db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, series_id, voucher_type, voucher_number, date, total_paise, is_cancelled)
      VALUES (?, 'vt_sales', 'ser_sales_default', 'Sales', ?, ?, ?, 0)
    `);

    const insertEntry = db.prepare(`
      INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (let v = 1; v <= voucherCount; v++) {
      const vchId = `bench_vch_${v}`;
      const vchNum = `INV/${String(v).padStart(5, '0')}`;
      const day = ((v % 28) + 1).toString().padStart(2, '0');
      const month = ((v % 12) + 1).toString().padStart(2, '0');
      const vDate = `2024-${month}-${day}`;
      const custId = `led_bench_cust_${(v % 50) + 1}`;
      const amtPaise = 50000;

      insertVch.run(vchId, vchNum, vDate, amtPaise);
      insertEntry.run(`ve_${v}_dr`, vchId, 0, custId, 'Dr', amtPaise, vDate);
      insertEntry.run(`ve_${v}_cr`, vchId, 1, 'led_bench_sales_1', 'Cr', amtPaise, vDate);
    }
  });

  seedTx();
  db.close();
}
