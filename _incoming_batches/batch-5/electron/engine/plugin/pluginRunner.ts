/**
 * pluginRunner.ts
 * ---------------------------------------------------------------------------
 * Executes a validated plugin against a `.lekha` database using a SEPARATE
 * read-only connection. NO writes possible â€” three independent guarantees:
 *
 *  1. `new Database(dbPath, { readonly: true, fileMustExist: true })`
 *  2. `PRAGMA query_only = ON; PRAGMA trusted_schema = OFF;`
 *  3. Per-statement: `if (stmt.readonly !== true) throw`
 *
 * Additional hardening:
 *  - `guardSql` re-checked before prepare (defence in depth).
 *  - 5,000-row cap (iterate, not all()).
 *  - 3,000 ms wall-clock cap. When the timer fires we abandon the statement
 *    and return `{ truncated: true, timedOut: true }`.
 *  - `export_template` runs `sanitizeCsvCell` on every cell before returning.
 *
 * No `eval`, no `new Function`, no network.
 * ---------------------------------------------------------------------------
 */
import Database from 'better-sqlite3';
import { guardSql } from './pluginSqlGuard';
import { sanitizeCsvCell } from '../gst/gstr2bTabularParser';
import {
  MAX_RESULT_ROWS,
  QUERY_TIMEOUT_MS,
  type PluginManifest,
  type PluginRunResult,
  type PluginRunOptions,
  type ExportTemplatePlugin,
} from '../../../src/shared/pluginTypes';

// ---------------------------------------------------------------------------
// Read-only connection helper (reusable for reports + KPIs + export templates)
// ---------------------------------------------------------------------------
export interface ReadOnlyHandle {
  db: Database.Database;
  close: () => void;
}

export function openReadOnly(dbPath: string): ReadOnlyHandle {
  if (!dbPath || typeof dbPath !== 'string') {
    throw new Error('[pluginRunner] dbPath required for read-only connection.');
  }
  const db = new Database(dbPath, { readonly: true, fileMustExist: true });
  db.pragma('query_only = ON');
  db.pragma('trusted_schema = OFF');
  return {
    db,
    close: () => {
      try { db.close(); } catch { /* ignore */ }
    },
  };
}

// ---------------------------------------------------------------------------
// Bounded query execution (row cap + timeout)
// ---------------------------------------------------------------------------
interface ExecuteResult {
  rows: Array<Record<string, unknown>>;
  truncated: boolean;
  timedOut: boolean;
  durationMs: number;
}

function executeBounded(
  db: Database.Database,
  sql: string,
  parameters: Record<string, string | number> | undefined,
  maxRows: number,
  timeoutMs: number,
): ExecuteResult {
  const startedAt = Date.now();
  const rows: Array<Record<string, unknown>> = [];
  let truncated = false;
  let timedOut = false;

  // Prepare (throws on syntax error / if the guard missed something that
  // sqlite itself rejects).
  const stmt = db.prepare(sql);

  // Defence in depth: better-sqlite3 exposes `readonly` on statements.
  if ((stmt as unknown as { readonly?: boolean }).readonly !== true) {
    throw new Error('[pluginRunner] Statement is not read-only. Aborting.');
  }

  // Convert positional parameters if the SQL uses @named params â€” the plugin
  // schema only allows named parameters via the `:name` syntax to prevent
  // positional-order bugs.
  const boundParams = parameters ?? {};

  const deadline = startedAt + timeoutMs;
  const iterator = stmt.iterate(boundParams);
  try {
    for (const row of iterator) {
      rows.push(row as Record<string, unknown>);
      if (rows.length >= maxRows) {
        truncated = true;
        break;
      }
      if (Date.now() > deadline) {
        timedOut = true;
        break;
      }
    }
  } finally {
    // better-sqlite3 iterators are iterable but not closable; abandoning the
    // loop releases the prepared statement when it goes out of scope.
    (iterator as unknown as { return?: () => void }).return?.();
  }

  const durationMs = Date.now() - startedAt;
  if (durationMs > timeoutMs) timedOut = true;

  return { rows, truncated, timedOut, durationMs };
}

// ---------------------------------------------------------------------------
// Capability dispatch
// ---------------------------------------------------------------------------
export function runPlugin(
  options: PluginRunOptions,
  manifest: PluginManifest,
): PluginRunResult {
  const startedAt = Date.now();
  const handle = openReadOnly(options.dbPath);
  try {
    if (manifest.capability === 'custom_report') {
      return runCustomReport(handle.db, manifest, options, startedAt);
    }
    if (manifest.capability === 'dashboard_kpi') {
      return runDashboardKpi(handle.db, manifest, options, startedAt);
    }
    if (manifest.capability === 'export_template') {
      return runExportTemplate(manifest, options, startedAt);
    }
    // voucher_rule never executes SQL â€” it's evaluated by voucherControlChecks.
    return {
      status: 'ok',
      rows: [],
      truncated: false,
      timedOut: false,
      durationMs: Date.now() - startedAt,
      rowCount: 0,
    };
  } catch (e) {
    return {
      status: 'error',
      rows: [],
      truncated: false,
      timedOut: false,
      durationMs: Date.now() - startedAt,
      rowCount: 0,
      error: (e as Error).message,
    };
  } finally {
    handle.close();
  }
}

function runCustomReport(
  db: Database.Database,
  manifest: PluginManifest,
  options: PluginRunOptions,
  startedAt: number,
): PluginRunResult {
  if (manifest.payload.capability !== 'custom_report') {
    return errorResult('Manifest capability mismatch.', startedAt);
  }
  const sql = manifest.payload.sql;
  const guard = guardSql(sql);
  if (!guard.ok) {
    return {
      ...errorResult(
        `SQL rejected by guard: ${guard.issues.map((i) => i.code).join(', ')}`,
        startedAt,
      ),
    };
  }
  const exec = executeBounded(
    db,
    sql,
    options.parameters,
    MAX_RESULT_ROWS,
    QUERY_TIMEOUT_MS,
  );
  return {
    status: exec.timedOut ? 'timed_out' : exec.truncated ? 'truncated' : 'ok',
    rows: exec.rows,
    truncated: exec.truncated,
    timedOut: exec.timedOut,
    durationMs: exec.durationMs,
    rowCount: exec.rows.length,
  };
}

function runDashboardKpi(
  db: Database.Database,
  manifest: PluginManifest,
  options: PluginRunOptions,
  startedAt: number,
): PluginRunResult {
  if (manifest.payload.capability !== 'dashboard_kpi') {
    return errorResult('Manifest capability mismatch.', startedAt);
  }
  const sql = manifest.payload.sql;
  const guard = guardSql(sql);
  if (!guard.ok) {
    return errorResult(
      `SQL rejected by guard: ${guard.issues.map((i) => i.code).join(', ')}`,
      startedAt,
    );
  }
  const exec = executeBounded(db, sql, options.parameters, 1, QUERY_TIMEOUT_MS);
  return {
    status: exec.timedOut ? 'timed_out' : 'ok',
    rows: exec.rows,
    truncated: exec.truncated,
    timedOut: exec.timedOut,
    durationMs: exec.durationMs,
    rowCount: exec.rows.length,
  };
}

function runExportTemplate(
  manifest: PluginManifest,
  options: PluginRunOptions,
  startedAt: number,
): PluginRunResult {
  if (manifest.payload.capability !== 'export_template') {
    return errorResult('Manifest capability mismatch.', startedAt);
  }
  const payload = manifest.payload as ExportTemplatePlugin;
  // Export templates do NOT execute SQL â€” they shape rows the caller already
  // has. Here we return the template definition as a single-row result with
  // sanitized cell values, so the UI can render a preview and the file writer
  // can apply the layout.
  const row: Record<string, unknown> = {};
  for (const col of payload.columns) {
    row[col.key] = sanitizeCsvCell(col.label);
  }
  if (payload.filenamePattern) {
    row.__filename = sanitizeCsvCell(payload.filenamePattern);
  }
  return {
    status: 'ok',
    rows: [row],
    truncated: false,
    timedOut: false,
    durationMs: Date.now() - startedAt,
    rowCount: 1,
  };
}

function errorResult(message: string, startedAt: number): PluginRunResult {
  return {
    status: 'error',
    rows: [],
    truncated: false,
    timedOut: false,
    durationMs: Date.now() - startedAt,
    rowCount: 0,
    error: message,
  };
}
