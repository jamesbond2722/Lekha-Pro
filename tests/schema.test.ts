import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Database Schema Validation', () => {
  const companySqlPath = path.resolve(__dirname, '../electron/migrations/001_init.sql');
  const appSqlPath = path.resolve(__dirname, '../electron/migrations/app_init.sql');
  const schemaDocPath = path.resolve(__dirname, '../docs/SCHEMA.md');

  it('migration files exist and are readable', () => {
    expect(fs.existsSync(companySqlPath)).toBe(true);
    expect(fs.existsSync(appSqlPath)).toBe(true);
    expect(fs.existsSync(schemaDocPath)).toBe(true);
  });

  it('001_init.sql defines all required 14 per-company tables', () => {
    const sql = fs.readFileSync(companySqlPath, 'utf-8');
    const requiredTables = [
      'settings',
      'account_groups',
      'ledgers',
      'units',
      'stock_groups',
      'stock_categories',
      'godowns',
      'stock_items',
      'voucher_types',
      'vouchers',
      'voucher_entries',
      'stock_movements',
      'bill_references',
      'audit_log'
    ];

    for (const table of requiredTables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });

  it('app_init.sql defines all required 3 global app tables', () => {
    const sql = fs.readFileSync(appSqlPath, 'utf-8');
    const requiredTables = ['users', 'companies', 'app_settings'];

    for (const table of requiredTables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });

  it('strictly prohibits REAL or FLOAT column types (Rule 1 & Rule 2)', () => {
    const sql = fs.readFileSync(companySqlPath, 'utf-8');
    // Ensure no column is typed as REAL, FLOAT, or DOUBLE PRECISION
    const columnLines = sql
      .split('\n')
      .map(line => line.trim())
      .filter(line => !line.startsWith('--') && line.length > 0);

    for (const line of columnLines) {
      expect(line).not.toMatch(/\s+(REAL|FLOAT|DOUBLE)\b/i);
    }

    // Must use INTEGER for paise and qty_milli
    expect(sql).toContain('opening_balance_paise INTEGER');
    expect(sql).toContain('total_paise INTEGER');
    expect(sql).toContain('amount_paise INTEGER');
    expect(sql).toContain('opening_qty_milli INTEGER');
    expect(sql).toContain('qty_milli INTEGER');
  });

  it('includes PRAGMA user_version and foreign key pragmas', () => {
    const sql = fs.readFileSync(companySqlPath, 'utf-8');
    expect(sql).toContain('PRAGMA foreign_keys = ON;');
    expect(sql).toContain('PRAGMA user_version = 1;');
  });
});
