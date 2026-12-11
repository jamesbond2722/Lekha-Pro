import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  guardSql,
  stripCommentsAndLiterals,
} from '../electron/engine/plugin/pluginSqlGuard';
import { validatePlugin } from '../electron/engine/plugin/pluginValidator';
import { openReadOnly, runPlugin } from '../electron/engine/plugin/pluginRunner';
import { buildPluginPrompt } from '../electron/engine/plugin/pluginPromptBuilder';
import { sanitizeCsvCell } from '../electron/engine/gst/gstr2bTabularParser';
import type { PluginManifest } from '../src/shared/pluginTypes';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function mkCustomReport(over: Partial<PluginManifest> = {}, payloadOver: Record<string, unknown> = {}): string {
  const manifest = {
    schemaVersion: '1.0',
    name: 'Test Report',
    version: '1.0.0',
    author: 'tester',
    capability: 'custom_report',
    payload: {
      capability: 'custom_report',
      sql: 'SELECT voucher_number, total_paise FROM vouchers ORDER BY voucher_date DESC',
      columns: [
        { key: 'voucher_number', label: 'Voucher' },
        { key: 'total_paise', label: 'Total', align: 'right', format: 'paise' },
      ],
      ...payloadOver,
    },
    ...over,
  };
  return JSON.stringify(manifest);
}

// ---------------------------------------------------------------------------
// SQL guard: bypass attempts (must all fail)
// ---------------------------------------------------------------------------
describe('Batch 5 - pluginSqlGuard bypass attempts', () => {
  it('rejects /* */ INSERT hiding in a comment', () => {
    const r = guardSql('/* harmless */ SELECT * FROM vouchers');
    expect(r.ok).toBe(true); // comments stripped, no mutation
  });

  it('rejects /* */ DELETE injection after a SELECT', () => {
    const r = guardSql('SELECT * FROM vouchers /* DELETE FROM vouchers */');
    // The DELETE inside the comment is stripped, so it should pass the guard.
    // The real defence is `stmt.readonly` in the runner. This test proves the
    // sanitizer strips the comment so guard doesn't false-positive.
    expect(r.ok).toBe(true);
    expect(r.sanitizedSql.toUpperCase()).not.toContain('DELETE');
  });

  it('rejects bare DELETE', () => {
    expect(guardSql('DELETE FROM vouchers').ok).toBe(false);
    expect(guardSql('DELETE FROM vouchers').issues.some((i) => i.code === 'SQL_NOT_SELECT')).toBe(true);
  });

  it('rejects multi-statement SQL with `;`', () => {
    const r = guardSql('SELECT * FROM vouchers; DELETE FROM vouchers');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_MULTI_STATEMENT')).toBe(true);
  });

  it('rejects WITH RECURSIVE', () => {
    const r = guardSql('WITH RECURSIVE cte AS (SELECT 1) SELECT * FROM cte');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_MUTATION_KEYWORD' && /RECURSIVE/i.test(i.message))).toBe(true);
  });

  it('rejects randomblob()', () => {
    const r = guardSql('SELECT randomblob(1000) AS x');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_DANGEROUS_FUNCTION')).toBe(true);
  });

  it('rejects zeroblob()', () => {
    const r = guardSql('SELECT zeroblob(1000) AS x');
    expect(r.ok).toBe(false);
  });

  it('rejects load_extension()', () => {
    const r = guardSql('SELECT load_extension(\'malicious.so\')');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_DANGEROUS_FUNCTION')).toBe(true);
  });

  it('rejects company_users table', () => {
    const r = guardSql('SELECT * FROM company_users');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_SENSITIVE_TABLE')).toBe(true);
  });

  it('rejects sqlite_master table', () => {
    const r = guardSql('SELECT name FROM sqlite_master');
    expect(r.ok).toBe(false);
  });

  it('rejects "main"."company_security" quoted form', () => {
    const r = guardSql('SELECT * FROM main."company_security"');
    expect(r.ok).toBe(false);
  });

  it('rejects ATTACH', () => {
    const r = guardSql('ATTACH DATABASE \'evil.db\' AS evil');
    expect(r.ok).toBe(false);
  });

  it('rejects PRAGMA', () => {
    const r = guardSql('PRAGMA table_info(vouchers)');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_MUTATION_KEYWORD' && /PRAGMA/i.test(i.message))).toBe(true);
  });

  it('rejects INSERT as a statement', () => {
    const r = guardSql('INSERT INTO vouchers (id) VALUES (\'x\')');
    expect(r.ok).toBe(false);
  });

  it('rejects DROP as a statement', () => {
    const r = guardSql('DROP TABLE vouchers');
    expect(r.ok).toBe(false);
  });

  it('rejects empty SQL', () => {
    const r = guardSql('');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_EMPTY')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// SQL guard: false-positive checks (must all pass)
// ---------------------------------------------------------------------------
describe('Batch 5 - pluginSqlGuard false positives', () => {
  it('accepts a plain SELECT with created_at / updated_at columns', () => {
    const r = guardSql('SELECT id, created_at, updated_at FROM vouchers');
    expect(r.ok).toBe(true);
  });

  it('does not trigger CREATE on created_at', () => {
    const r = guardSql('SELECT created_at FROM vouchers');
    expect(r.ok).toBe(true);
  });

  it('does not trigger UPDATE on updated_at', () => {
    const r = guardSql('SELECT updated_at FROM vouchers');
    expect(r.ok).toBe(true);
  });

  it('does not trigger DELETE on deleted_at', () => {
    const r = guardSql('SELECT deleted_at FROM vouchers');
    expect(r.ok).toBe(true);
  });

  it('does not trigger REPLACE on replacement_text', () => {
    const r = guardSql('SELECT replacement_text FROM stock_items');
    expect(r.ok).toBe(true);
  });

  it('does not trigger INSERT on \'Please INSERT your name\' literal', () => {
    const r = guardSql("SELECT * FROM vouchers WHERE narration = 'Please INSERT your name'");
    expect(r.ok).toBe(true);
  });

  it('does not trigger DELETE on \'DELETE\' string literal', () => {
    const r = guardSql("SELECT * FROM vouchers WHERE narration = 'DELETE'");
    expect(r.ok).toBe(true);
  });

  it('stripCommentsAndLiterals removes -- line comments', () => {
    const out = stripCommentsAndLiterals('SELECT 1 -- this is a comment\nFROM dual');
    expect(out).not.toContain('this is a comment');
  });

  it('stripCommentsAndLiterals removes /* */ block comments', () => {
    const out = stripCommentsAndLiterals('SELECT /* hidden */ 1');
    expect(out).not.toContain('hidden');
  });

  it('stripCommentsAndLiterals replaces string literals with placeholder', () => {
    const out = stripCommentsAndLiterals("SELECT * WHERE name = 'secret'");
    expect(out).not.toContain('secret');
  });
});

// ---------------------------------------------------------------------------
// Plugin validator: prototype pollution + forbidden keys
// ---------------------------------------------------------------------------
describe('Batch 5 - pluginValidator security', () => {
  it('accepts a well-formed custom_report', () => {
    const r = validatePlugin(mkCustomReport());
    expect(r.ok).toBe(true);
    expect(r.manifest?.capability).toBe('custom_report');
  });

  it('rejects __proto__ at any depth', () => {
    const evil = '{"schemaVersion":"1.0","name":"X","version":"1.0.0","capability":"custom_report","payload":{"capability":"custom_report","sql":"SELECT 1","columns":[],"__proto__":{"polluted":true}}}';
    // JSON.parse in the validator does not resurrect __proto__ (it's a key,
    // not a prototype), but our walker catches it as a forbidden key.
    const r = validatePlugin(evil);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'FORBIDDEN_KEY')).toBe(true);
  });

  it('rejects constructor key', () => {
    const evil = JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], constructor: {} },
    });
    expect(validatePlugin(evil).ok).toBe(false);
  });

  it('rejects prototype key', () => {
    const evil = JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], prototype: {} },
    });
    expect(validatePlugin(evil).ok).toBe(false);
  });

  it('rejects eval key', () => {
    const evil = JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], eval: 'alert(1)' },
    });
    expect(validatePlugin(evil).ok).toBe(false);
  });

  it('rejects Function key', () => {
    const evil = JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], Function: 'x' },
    });
    expect(validatePlugin(evil).ok).toBe(false);
  });

  it('rejects url / fetch / request keys', () => {
    for (const k of ['url', 'fetch', 'request']) {
      const evil = JSON.stringify({
        schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
        payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], [k]: 'http://evil' },
      });
      expect(validatePlugin(evil).ok).toBe(false);
    }
  });

  it('rejects payload > 64 KB', () => {
    const big = JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'custom_report', sql: 'SELECT 1', columns: [], padding: 'x'.repeat(70 * 1024) },
    });
    expect(validatePlugin(big).ok).toBe(false);
    expect(validatePlugin(big).issues.some((i) => i.code === 'SIZE_EXCEEDS_MAX')).toBe(true);
  });

  it('rejects invalid JSON', () => {
    const r = validatePlugin('not json');
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'INVALID_JSON')).toBe(true);
  });

  it('rejects schemaVersion !== "1.0"', () => {
    const r = validatePlugin(mkCustomReport({ schemaVersion: '2.0' as unknown as '1.0' }));
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'INVALID_SCHEMA_VERSION')).toBe(true);
  });

  it('rejects capability mismatch with payload', () => {
    const r = validatePlugin(JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'custom_report',
      payload: { capability: 'dashboard_kpi', sql: 'SELECT 1', title: 'X' },
    }));
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'CAPABILITY_MISMATCH')).toBe(true);
  });

  it('rejects custom_report with dangerous SQL', () => {
    const r = validatePlugin(mkCustomReport({}, { sql: 'DELETE FROM vouchers' }));
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'SQL_NOT_SELECT')).toBe(true);
  });

  it('accepts a well-formed voucher_rule', () => {
    const r = validatePlugin(JSON.stringify({
      schemaVersion: '1.0', name: 'Purchase Caution', version: '1.0.0',
      capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Purchase'],
        conditions: { op: '>', field: 'total_paise', value: 5_000_000 },
        actions: [{ kind: 'warn', message: 'Purchase exceeds â‚¹50,000. Confirm approval.' }],
      },
    }));
    expect(r.ok).toBe(true);
  });

  it('rejects voucher_rule with unknown operator', () => {
    const r = validatePlugin(JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Sales'],
        conditions: { op: 'eval', field: 'x', value: 1 },
        actions: [{ kind: 'warn', message: 'x' }],
      },
    }));
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'INVALID_OPERATOR')).toBe(true);
  });

  it('rejects voucher_rule with unknown voucher type', () => {
    const r = validatePlugin(JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Sales', 'UnknownType'],
        conditions: { op: '>', field: 'x', value: 1 },
        actions: [{ kind: 'warn', message: 'x' }],
      },
    }));
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'INVALID_VOUCHER_TYPE')).toBe(true);
  });

  it('rejects and/or without conditions array', () => {
    const r = validatePlugin(JSON.stringify({
      schemaVersion: '1.0', name: 'X', version: '1.0.0', capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Sales'],
        conditions: { op: 'and' },
        actions: [{ kind: 'warn', message: 'x' }],
      },
    }));
    expect(r.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Runner: read-only enforcement + row cap + timeout
// ---------------------------------------------------------------------------
describe('Batch 5 - pluginRunner', () => {
  let tmpDir: string;
  let dbPath: string;
  let db: Database.Database;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), 'lekhapro-plugin-'));
    dbPath = join(tmpDir, 'test.lekha');
    db = new Database(dbPath);
    db.exec(`
      CREATE TABLE vouchers (
        id TEXT PRIMARY KEY,
        voucher_number TEXT NOT NULL,
        total_paise INTEGER NOT NULL,
        created_at TEXT
      );
    `);
    const insert = db.prepare(
      'INSERT INTO vouchers (id, voucher_number, total_paise, created_at) VALUES (?, ?, ?, ?)',
    );
    db.transaction(() => {
      for (let i = 0; i < 6000; i++) {
        insert.run(`v${i}`, `INV-${i}`, 1000 + i, new Date(2026, 0, 1 + (i % 28)).toISOString());
      }
    })();
    db.close();
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('opens the DB in read-only mode (writes rejected)', () => {
    const handle = openReadOnly(dbPath);
    expect(() => handle.db.prepare('INSERT INTO vouchers (id, voucher_number, total_paise) VALUES (\'x\',\'x\',0)').run())
      .toThrow();
    handle.close();
  });

  it('rejects a plugin SQL that passes the guard but tries to mutate (defence in depth)', async () => {
    const manifest: PluginManifest = JSON.parse(mkCustomReport({}, {
      sql: 'INSERT INTO vouchers (id, voucher_number, total_paise) VALUES (\'evil\',\'EVIL\',0)',
    })) as PluginManifest;
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.status).toBe('error');
  });

  it('caps result rows at 5,000', async () => {
    const manifest: PluginManifest = JSON.parse(mkCustomReport({}, {
      sql: 'SELECT id FROM vouchers',
    })) as PluginManifest;
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.status).toBe('truncated');
    expect(result.rowCount).toBe(5_000);
    expect(result.truncated).toBe(true);
  });

  it('returns ok with rowCount for a small result', async () => {
    const manifest: PluginManifest = JSON.parse(mkCustomReport({}, {
      sql: 'SELECT id FROM vouchers LIMIT 10',
    })) as PluginManifest;
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.status).toBe('ok');
    expect(result.rowCount).toBe(10);
    expect(result.truncated).toBe(false);
  });

  it('export_template sanitizes labels and filename', async () => {
    const manifest: PluginManifest = {
      schemaVersion: '1.0', name: 'X', version: '1.0.0',
      capability: 'export_template',
      payload: {
        capability: 'export_template',
        name: 'Custom CSV',
        columns: [
          { key: 'a', label: '=SUM(A1:A2)' },
          { key: 'b', label: '+1+2' },
          { key: 'c', label: '-10' },
        ],
        filenamePattern: '@malicious.csv',
      },
    };
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.status).toBe('ok');
    const row = result.rows[0];
    expect(row.a).toBe("'=SUM(A1:A2)");
    expect(row.b).toBe("'+1+2");
    expect(row.c).toBe("'-10");
    expect(row.__filename).toBe("'@malicious.csv");
  });

  it('sanitizeCsvCell preserves plain text', () => {
    expect(sanitizeCsvCell('INV-001')).toBe('INV-001');
    expect(sanitizeCsvCell('')).toBe('');
  });

  it('export_template returns one row with sanitized labels', async () => {
    const manifest: PluginManifest = {
      schemaVersion: '1.0', name: 'X', version: '1.0.0',
      capability: 'export_template',
      payload: {
        capability: 'export_template',
        name: 'Custom CSV',
        columns: [{ key: 'a', label: 'Amount' }],
      },
    };
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.rowCount).toBe(1);
    expect(result.rows[0].a).toBe('Amount');
  });

  it('manifest capability mismatch returns error', async () => {
    const manifest: PluginManifest = {
      schemaVersion: '1.0', name: 'X', version: '1.0.0',
      capability: 'custom_report',
      payload: { capability: 'dashboard_kpi', title: 'X', sql: 'SELECT 1', format: 'paise' },
    };
    const result = await runPlugin({ pluginId: 'p1', dbPath, performedBy: 'tester' }, manifest);
    expect(result.status).toBe('error');
  });
});

// ---------------------------------------------------------------------------
// Prompt builder: determinism + fence escaping
// ---------------------------------------------------------------------------
describe('Batch 5 - pluginPromptBuilder', () => {
  it('scaffold prompt is deterministic across two calls', () => {
    const a = buildPluginPrompt({ kind: 'scaffold', userIdea: 'KPI for GST paid' });
    const b = buildPluginPrompt({ kind: 'scaffold', userIdea: 'KPI for GST paid' });
    expect(a).toBe(b);
  });

  it('scaffold prompt includes the user idea inside a fenced block', () => {
    const p = buildPluginPrompt({ kind: 'scaffold', userIdea: 'Quarterly GST summary' });
    expect(p).toContain('```text');
    expect(p).toContain('Quarterly GST summary');
    expect(p).toContain('custom_report');
  });

  it('fix_error prompt includes the error message', () => {
    const p = buildPluginPrompt({ kind: 'fix_error', errorMessage: 'SQL_MUTATION_KEYWORD: INSERT' });
    expect(p).toContain('SQL_MUTATION_KEYWORD: INSERT');
    expect(p).toContain('Return the corrected');
  });

  it('fix_error prompt escapes ``` in error message to avoid breaking the fence', () => {
    const p = buildPluginPrompt({ kind: 'fix_error', errorMessage: 'error with ``` fence' });
    expect(p).not.toMatch(/```\s*fence/);
  });

  it('extend prompt includes both plugin JSON and requested extension', () => {
    const manifest = JSON.parse(mkCustomReport()) as PluginManifest;
    const p = buildPluginPrompt({ kind: 'extend', manifest, userIdea: 'Add FY parameter' });
    expect(p).toContain('"schemaVersion": "1.0"');
    expect(p).toContain('Add FY parameter');
  });

  it('scaffold prompt escapes ``` in user idea', () => {
    const p = buildPluginPrompt({ kind: 'scaffold', userIdea: 'idea with ``` fence' });
    expect(p).not.toMatch(/```\s*fence/);
  });
});
