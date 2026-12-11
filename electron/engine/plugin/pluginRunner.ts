/**
 * pluginRunner.ts
 * ---------------------------------------------------------------------------
 * Executes sandboxed plugins in a worker_thread so long queries can be
 * interrupted via `worker.terminate()`.
 *
 * Phase 1A Fix (PG1 / RC-4 / F4.5):
 *   - Resolves `pluginRunnerWorker.cjs` (never `.js`, avoiding ES module scope
 *     errors under `"type": "module"`).
 *   - Formats raw Node/SQLite stack traces into calm plain-English messages.
 *   - Exposes `probePluginHealth()` for startup self-check and auto-disable
 *     after 3 consecutive failures.
 * ---------------------------------------------------------------------------
 */
import { Worker } from 'node:worker_threads';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { guardSql } from './pluginSqlGuard';
import { sanitizeCsvCell } from '../../../src/shared/csvSanitizer';
import {
  MAX_RESULT_ROWS,
  QUERY_TIMEOUT_MS,
  type PluginManifest,
  type PluginRunResult,
  type PluginRunOptions,
  type ExportTemplatePlugin,
} from '../../../src/shared/pluginTypes';

export const WORKER_FILENAME = 'pluginRunnerWorker.cjs';
const WORKER_PATH = resolve(__dirname, WORKER_FILENAME);

interface WorkerReply {
  type: 'result' | 'error';
  rows?: Array<Record<string, unknown>>;
  truncated?: boolean;
  durationMs?: number;
  error?: string;
}

export interface PluginHealthProbeResult {
  ok: boolean;
  message: string;
}

function toPlainPluginError(raw: unknown): string {
  const text = raw instanceof Error ? raw.message : String(raw ?? '');
  if (!text) return 'This add-on could not finish running. Your accounting data is safe.';
  if (/require is not defined|ERR_REQUIRE_ESM/i.test(text)) {
    return 'Add-on worker format mismatch. Please rebuild the application desktop bundle.';
  }
  if (/no such table|no such column/i.test(text)) {
    return 'This add-on expects data fields that are not present in this company file.';
  }
  if (/readonly|attempt to write|not read-only/i.test(text)) {
    return 'Blocked for safety: add-ons are read-only and cannot modify your books.';
  }
  if (/exceeded|timed out|terminated/i.test(text)) {
    return 'This add-on took too long to respond and was safely stopped.';
  }
  return `Add-on could not run: ${text.split('\n')[0].slice(0, 160)}`;
}

function runInProcessFallback(
  dbPath: string,
  sql: string,
  params: Record<string, string | number>,
  maxRows: number,
): { rows: Array<Record<string, unknown>>; truncated: boolean; durationMs: number; timedOut: boolean; error?: string } {
  const startedAt = Date.now();
  let roDb: Database.Database | null = null;
  try {
    roDb = new Database(dbPath, { readonly: true, fileMustExist: true });
    roDb.pragma('query_only = ON');
    roDb.pragma('trusted_schema = OFF');
    const stmt = roDb.prepare(sql);
    if (!stmt.readonly) {
      return {
        rows: [],
        truncated: false,
        durationMs: Date.now() - startedAt,
        timedOut: false,
        error: 'Blocked for safety: add-ons are read-only and cannot modify your books.',
      };
    }
    const rows: Array<Record<string, unknown>> = [];
    let truncated = false;
    for (const row of stmt.iterate(params)) {
      if (rows.length >= maxRows) {
        truncated = true;
        break;
      }
      rows.push(row as Record<string, unknown>);
    }
    return { rows, truncated, durationMs: Date.now() - startedAt, timedOut: false };
  } catch (e: unknown) {
    return { rows: [], truncated: false, durationMs: Date.now() - startedAt, timedOut: false, error: toPlainPluginError(e) };
  } finally {
    try { roDb?.close(); } catch { /* ignore */ }
  }
}

function runInWorker(
  dbPath: string,
  sql: string,
  params: Record<string, string | number>,
  maxRows: number,
  timeoutMs: number,
): Promise<{ rows: Array<Record<string, unknown>>; truncated: boolean; durationMs: number; timedOut: boolean; error?: string }> {
  if (!existsSync(WORKER_PATH)) {
    return Promise.resolve(runInProcessFallback(dbPath, sql, params, maxRows));
  }
  return new Promise((resolvePromise) => {
    const startedAt = Date.now();
    const worker = new Worker(WORKER_PATH);
    let settled = false;
    const finish = (payload: {
      rows: Array<Record<string, unknown>>;
      truncated: boolean;
      durationMs: number;
      timedOut: boolean;
      error?: string;
    }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolvePromise(payload);
    };
    const timer = setTimeout(() => {
      finish({
        rows: [],
        truncated: false,
        durationMs: Date.now() - startedAt,
        timedOut: true,
        error: `This add-on took longer than ${timeoutMs} ms and was safely stopped.`,
      });
    }, timeoutMs);
    worker.on('message', (reply: WorkerReply) => {
      if (reply.type === 'result') {
        finish({
          rows: reply.rows ?? [],
          truncated: reply.truncated ?? false,
          durationMs: reply.durationMs ?? (Date.now() - startedAt),
          timedOut: false,
        });
      } else {
        finish({
          rows: [],
          truncated: false,
          durationMs: Date.now() - startedAt,
          timedOut: false,
          error: toPlainPluginError(reply.error),
        });
      }
    });
    worker.on('error', (e: unknown) => {
      finish({ rows: [], truncated: false, durationMs: Date.now() - startedAt, timedOut: false, error: toPlainPluginError(e) });
    });
    worker.postMessage({ type: 'run', dbPath, sql, params, maxRows });
  });
}

export function probePluginHealth(dbPath: string, manifest: PluginManifest): PluginHealthProbeResult {
  if (manifest.capability === 'export_template' || manifest.capability === 'voucher_rule') {
    return { ok: true, message: 'Ready' };
  }
  const payload = manifest.payload as { sql?: string };
  const sql = payload?.sql ?? '';
  const guard = guardSql(sql);
  if (!guard.ok) {
    return { ok: false, message: `SQL safety check failed (${guard.issues.map((i) => i.code).join(', ')}).` };
  }
  let roDb: Database.Database | null = null;
  try {
    roDb = new Database(dbPath, { readonly: true, fileMustExist: true });
    roDb.pragma('query_only = ON');
    roDb.pragma('trusted_schema = OFF');
    const stmt = roDb.prepare(sql);
    if (!stmt.readonly) {
      return { ok: false, message: 'Blocked for safety: add-on query is not read-only.' };
    }
    return { ok: true, message: 'Ready' };
  } catch (e: unknown) {
    return { ok: false, message: toPlainPluginError(e) };
  } finally {
    try { roDb?.close(); } catch { /* ignore */ }
  }
}

export function runPlugin(options: PluginRunOptions, manifest: PluginManifest): Promise<PluginRunResult> {
  const startedAt = Date.now();
  const payloadCapability = (manifest.payload as { capability?: string } | undefined)?.capability;
  if (payloadCapability && payloadCapability !== manifest.capability) {
    return Promise.resolve({
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: Date.now() - startedAt, rowCount: 0,
      error: `Manifest capability "${manifest.capability}" does not match payload capability "${payloadCapability}".`,
    });
  }
  if (manifest.capability === 'export_template') {
    return Promise.resolve(runExportTemplate(manifest, startedAt));
  }
  if (manifest.capability === 'voucher_rule') {
    return Promise.resolve({ status: 'ok', rows: [], truncated: false, timedOut: false, durationMs: 0, rowCount: 0 });
  }
  const payload = manifest.payload as { sql?: string };
  const sql = payload.sql ?? '';
  const guard = guardSql(sql);
  if (!guard.ok) {
    return Promise.resolve({
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: Date.now() - startedAt, rowCount: 0,
      error: `SQL rejected by safety guard: ${guard.issues.map((i) => i.code).join(', ')}`,
    });
  }
  const maxRows = manifest.capability === 'dashboard_kpi' ? 1 : MAX_RESULT_ROWS;
  return runInWorker(options.dbPath, sql, options.parameters ?? {}, maxRows, QUERY_TIMEOUT_MS).then((r) => ({
    status: r.timedOut ? 'timed_out' : r.error ? 'error' : r.truncated ? 'truncated' : 'ok',
    rows: r.rows,
    truncated: r.truncated,
    timedOut: r.timedOut,
    durationMs: r.durationMs,
    rowCount: r.rows.length,
    error: r.error,
  }));
}

function runExportTemplate(manifest: PluginManifest, startedAt: number): PluginRunResult {
  const payload = manifest.payload as ExportTemplatePlugin;
  const row: Record<string, unknown> = {};
  for (const col of payload.columns) row[col.key] = sanitizeCsvCell(col.label);
  if (payload.filenamePattern) row.__filename = sanitizeCsvCell(payload.filenamePattern);
  return {
    status: 'ok',
    rows: [row],
    truncated: false,
    timedOut: false,
    durationMs: Date.now() - startedAt,
    rowCount: 1,
  };
}
