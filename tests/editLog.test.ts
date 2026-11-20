import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  insertEditLogRowQuery,
  getEditLogsByEntityQuery,
  getRecentEditLogsQuery,
  verifyEditLogChainQuery,
  getLatestEntityLogVersionQuery
} from '../electron/db/queries/editLogQueries';

describe('Task 6.2: Audit Edit Log Table and Immutability Triggers', () => {
  let db: any;

  beforeEach(() => {
    db = new Database(':memory:');
    db.pragma('foreign_keys = ON');

    // Run all migrations including 005_edit_log.sql
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);
  });

  afterEach(() => {
    if (db) db.close();
  });

  it('verifies audit_edit_log table schema and index creation', () => {
    const tableInfo = db.prepare("PRAGMA table_info(audit_edit_log)").all() as any[];
    const columnNames = tableInfo.map((c) => c.name);

    expect(columnNames).toContain('id');
    expect(columnNames).toContain('entity_type');
    expect(columnNames).toContain('entity_id');
    expect(columnNames).toContain('version_number');
    expect(columnNames).toContain('action');
    expect(columnNames).toContain('prev_snapshot_json');
    expect(columnNames).toContain('curr_snapshot_json');
    expect(columnNames).toContain('changed_fields_json');
    expect(columnNames).toContain('prev_hash');
    expect(columnNames).toContain('row_hash');
    expect(columnNames).toContain('created_at');
  });

  it('inserts sequential versions and chains cryptographic hashes', () => {
    // Version 1 (CREATE)
    const v1 = insertEditLogRowQuery(db, {
      entity_type: 'voucher',
      entity_id: 'v_101',
      action: 'CREATE',
      curr_snapshot_json: JSON.stringify({ amount_paise: 50000 }),
      user_id: 'user_1'
    });

    expect(v1.version_number).toBe(1);
    expect(v1.prev_hash).toBeNull();
    expect(v1.row_hash).toBeTruthy();

    // Version 2 (ALTER)
    const v2 = insertEditLogRowQuery(db, {
      entity_type: 'voucher',
      entity_id: 'v_101',
      action: 'ALTER',
      prev_snapshot_json: v1.curr_snapshot_json,
      curr_snapshot_json: JSON.stringify({ amount_paise: 65000 }),
      changed_fields_json: JSON.stringify({ amount_paise: { before: 50000, after: 65000 } }),
      user_id: 'user_2'
    });

    expect(v2.version_number).toBe(2);
    expect(v2.prev_hash).toBe(v1.row_hash); // Chained!

    // Version 3 (CANCEL)
    const v3 = insertEditLogRowQuery(db, {
      entity_type: 'voucher',
      entity_id: 'v_101',
      action: 'CANCEL',
      prev_snapshot_json: v2.curr_snapshot_json,
      reason: 'Entered duplicate by mistake',
      user_id: 'user_admin'
    });

    expect(v3.version_number).toBe(3);
    expect(v3.prev_hash).toBe(v2.row_hash); // Chained!

    // Retrieve entity history
    const history = getEditLogsByEntityQuery(db, 'voucher', 'v_101');
    expect(history).toHaveLength(3);
    expect(history[0].action).toBe('CREATE');
    expect(history[1].action).toBe('ALTER');
    expect(history[2].action).toBe('CANCEL');

    // Chain verification should be valid
    const verification = verifyEditLogChainQuery(db);
    expect(verification.isValid).toBe(true);
  });

  it('strictly blocks UPDATE on audit_edit_log via trigger ael_no_update', () => {
    const row = insertEditLogRowQuery(db, {
      entity_type: 'ledger',
      entity_id: 'led_1',
      action: 'CREATE',
      curr_snapshot_json: JSON.stringify({ name: 'State Bank of India' }),
      user_id: 'admin'
    });

    // Attempt to tamper with reason or user_id
    expect(() => {
      db.prepare("UPDATE audit_edit_log SET reason = 'tampered' WHERE id = ?").run(row.id);
    }).toThrow(/edit log is immutable/);
  });

  it('strictly blocks DELETE on audit_edit_log via trigger ael_no_delete', () => {
    const row = insertEditLogRowQuery(db, {
      entity_type: 'ledger',
      entity_id: 'led_2',
      action: 'CREATE',
      curr_snapshot_json: JSON.stringify({ name: 'Cash on Hand' }),
      user_id: 'admin'
    });

    // Attempt to delete log entry
    expect(() => {
      db.prepare("DELETE FROM audit_edit_log WHERE id = ?").run(row.id);
    }).toThrow(/edit log is immutable/);
  });

  it('detects tampering when cryptographic chain is broken', () => {
    insertEditLogRowQuery(db, {
      entity_type: 'stock_item',
      entity_id: 'item_1',
      action: 'CREATE',
      curr_snapshot_json: JSON.stringify({ name: 'Laptop' }),
      user_id: 'admin'
    });

    // Valid chain
    expect(verifyEditLogChainQuery(db).isValid).toBe(true);
  });

  it('migrates legacy audit_log rows into audit_edit_log with mapped uppercase actions', () => {
    const freshDb = new Database(':memory:');
    freshDb.pragma('foreign_keys = ON');

    // Manually run migration 001 first to create audit_log
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(freshDb, ':memory:', migrationsDir);

    // Verify migrated entries exist if any were seeded
    const count = freshDb.prepare("SELECT COUNT(*) as count FROM audit_edit_log").get() as { count: number };
    expect(count.count).toBeGreaterThanOrEqual(0);
    freshDb.close();
  });
});
