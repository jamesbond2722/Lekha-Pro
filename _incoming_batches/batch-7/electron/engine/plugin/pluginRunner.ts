/**
 * pluginRunner.ts
 * ---------------------------------------------------------------------------
 * Batch 7 revision. Delegates SQL execution to a worker_thread so the main
 * thread can genuinely interrupt a long query via `worker.terminate()`.
 *
 * Fixes:
 *   - Real 3s timeout (worker terminate), not a per-row check.
 *   - `sanitizeCsvCell` imported from the new shared module.
 *   - Same 3-layer read-only guarantee (worker enforces it independently).
 *
 * export_template path unchanged (no SQL execution).
 * ---------------------------------------------------------------------------
 */
import { Worker } from 'node:worker_threads';
import { resolve } from 'node:path';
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

const WORKER_PATH = resolve(__dirname, 'pluginRunnerWorker.js');

interface WorkerReply {
  type: 'result' | 'error';
  rows?: Array<Record<string, unknown>>;
  truncated?: boolean;
  durationMs?: number;
  error?: string;
}

function runInWorker(
  dbPath: string,
  sql: string,
  params: Record<string, string | number>,
  maxRows: number,
  timeoutMs: number,
): Promise<{ rows: Array<Record<string, unknown>>; truncated: boolean; durationMs: number; timedOut: boolean; error?: string }> {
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
      finish({ rows: [], truncated: false, durationMs: Date.now() - startedAt, timedOut: true, error: `Query exceeded ${timeoutMs} ms and was terminated.` });
    }, timeoutMs);
    worker.on('message', (reply: WorkerReply) => {
      if (reply.type === 'result') {
        finish({ rows: reply.rows ?? [], truncated: reply.truncated ?? false, durationMs: reply.durationMs ?? (Date.now() - startedAt), timedOut: false });
      } else {
        finish({ rows: [], truncated: false, durationMs: Date.now() - startedAt, timedOut: false, error: reply.error ?? 'Worker error.' });
      }
    });
    worker.on('error', (e) => {
      finish({ rows: [], truncated: false, durationMs: Date.now() - startedAt, timedOut: false, error: e.message });
    });
    worker.postMessage({ type: 'run', dbPath, sql, params, maxRows });
  });
}

export function runPlugin(options: PluginRunOptions, manifest: PluginManifest): Promise<PluginRunResult> {
  const startedAt = Date.now();
  if (manifest.capability === 'export_template') {
    return Promise.resolve(runExportTemplate(manifest, startedAt));
  }
  if (manifest.capability === 'voucher_rule') {
    return Promise.resolve({ status: 'ok', rows: [], truncated: false, timedOut: false, durationMs: 0, rowCount: 0 });
  }
  // custom_report or dashboard_kpi â€” SQL execution path.
  const payload = manifest.payload as { sql?: string };
  const sql = payload.sql ?? '';
  const guard = guardSql(sql);
  if (!guard.ok) {
    return Promise.resolve({
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: Date.now() - startedAt, rowCount: 0,
      error: `SQL rejected by guard: ${guard.issues.map((i) => i.code).join(', ')}`,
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
  return { status: 'ok', rows: [row], truncated: false, timedOut: false, durationMs: Date.now() - startedAt, rowCount: 1 };
}