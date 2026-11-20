import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';

describe('Chart of Accounts & ICAI Migration (002)', () => {
  const migration001Path = path.resolve(__dirname, '../electron/migrations/001_init.sql');
  const migration002Path = path.resolve(__dirname, '../electron/migrations/002_chart_of_accounts.sql');

  it('migration 002 exists and strictly prohibits floating-point types', () => {
    expect(fs.existsSync(migration002Path)).toBe(true);
    const sql = fs.readFileSync(migration002Path, 'utf-8');

    const columnLines = sql
      .split('\n')
      .map(line => line.trim())
      .filter(line => !line.startsWith('--') && line.length > 0);

    for (const line of columnLines) {
      expect(line).not.toMatch(/\s+(REAL|FLOAT|DOUBLE)\b/i);
    }

    // Must use integer basis points and paise
    expect(sql).toContain('profit_share_bp INTEGER');
    expect(sql).toContain('interest_rate_bp INTEGER');
    expect(sql).toContain('agreed_capital_paise INTEGER');
  });

  it('applies migration 002 on top of an existing database running migration 001', () => {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Run 001
    const sql001 = fs.readFileSync(migration001Path, 'utf-8');
    db.exec(sql001);
    db.exec('PRAGMA user_version = 1;');

    // Insert dummy group and ledger under 001 schema
    db.prepare(`
      INSERT INTO account_groups (id, name, nature)
      VALUES ('grp_test', 'Test Primary Group', 'Asset')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id)
      VALUES ('led_test', 'Test Ledger', 'grp_test')
    `).run();

    // Now run 002
    const sql002 = fs.readFileSync(migration002Path, 'utf-8');
    db.exec(sql002);
    db.exec('PRAGMA user_version = 2;');

    const versionRow = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(versionRow.user_version).toBe(2);

    // Verify existing data preserved
    const group = db.prepare('SELECT * FROM account_groups WHERE id = ?').get('grp_test') as any;
    expect(group.name).toBe('Test Primary Group');
    expect(group.is_system).toBe(0);
    expect(group.maturity_class).toBe('NA');

    const ledger = db.prepare('SELECT * FROM ledgers WHERE id = ?').get('led_test') as any;
    expect(ledger.name).toBe('Test Ledger');
    expect(ledger.msme_status).toBe('NONE');
    expect(ledger.partner_role).toBe('NONE');
    expect(ledger.is_reserved).toBe(0);

    // Verify new tables can insert rows
    db.prepare(`
      INSERT INTO entity_profile (id, entity_type, business_type, icai_level, gst_scheme, statement_format, created_at, updated_at)
      VALUES ('ep_1', 'PROPRIETORSHIP', 'TRADING', 'LEVEL_IV', 'REGULAR', 'ICAI_NCE', '2026-11-20', '2026-11-20')
    `).run();

    const profile = db.prepare('SELECT * FROM entity_profile WHERE id = ?').get('ep_1') as any;
    expect(profile.entity_type).toBe('PROPRIETORSHIP');
    expect(profile.partner_interest_placement).toBe('APPROPRIATION');

    db.prepare(`
      INSERT INTO partners (id, name, profit_share_bp, interest_rate_bp, agreed_capital_paise, created_at, updated_at)
      VALUES ('part_1', 'Rajesh Sharma', 6000, 1000, 50000000, '2026-11-20', '2026-11-20')
    `).run();

    const partner = db.prepare('SELECT * FROM partners WHERE id = ?').get('part_1') as any;
    expect(partner.profit_share_bp).toBe(6000);
    expect(partner.agreed_capital_paise).toBe(50000000);

    db.close();
  });

  it('runs all migrations sequentially on a fresh database via runMigrations', () => {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    const result = runMigrations(db, ':memory:', migrationsDir);

    expect(result.finalVersion).toBeGreaterThanOrEqual(2);
    expect(result.appliedFiles).toContain('001_init.sql');
    expect(result.appliedFiles).toContain('002_chart_of_accounts.sql');

    // Confirm tables exist
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
    const tableNames = tables.map(t => t.name);

    expect(tableNames).toContain('entity_profile');
    expect(tableNames).toContain('partners');
    expect(tableNames).toContain('fs_formats');
    expect(tableNames).toContain('fs_lines');
    expect(tableNames).toContain('account_groups');
    expect(tableNames).toContain('ledgers');

    db.close();
  });
});
