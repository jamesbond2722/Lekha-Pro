/**
 * pluginRunnerWorker.ts
 * ---------------------------------------------------------------------------
 * Worker-thread entry point for plugin SQL execution. The MAIN thread owns
 * the timer; the worker can be terminated mid-query with `worker.terminate()`
 * â€” a genuine interrupt, unlike the previous single-threaded per-row check.
 *
 * Protocol:
 *   parent -> worker: { type: 'run', dbPath, sql, params, maxRows }
 *   worker -> parent: { type: 'result', rows, truncated, durationMs }
 *                     { type: 'error', error }
 *
 * The worker opens the DB read-only, prepares, asserts stmt.readonly, then
 * iterates up to `maxRows`. It does NOT implement a timeout â€” the main
 * thread does that by calling `worker.terminate()`.
 * ---------------------------------------------------------------------------
 */
import { parentPort } from 'node:worker_threads';
import Database from 'better-sqlite3';

interface RunMessage {
  type: 'run';
  dbPath: string;
  sql: string;
  params: Record<string, string | number>;
  maxRows: number;
}

function isRunMessage(x: unknown): x is RunMessage {
  if (!x || typeof x !== 'object') return false;
  const m = x as Record<string, unknown>;
  return m.type === 'run'
    && typeof m.dbPath === 'string'
    && typeof m.sql === 'string'
    && typeof m.maxRows === 'number';
}

if (parentPort) {
  parentPort.on('message', (msg: unknown) => {
    if (!isRunMessage(msg)) {
      parentPort!.postMessage({ type: 'error', error: 'Invalid worker message.' });
      return;
    }
    const startedAt = Date.now();
    let db: Database.Database | null = null;
    try {
      db = new Database(msg.dbPath, { readonly: true, fileMustExist: true });
      db.pragma('query_only = ON');
      db.pragma('trusted_schema = OFF');

      const stmt = db.prepare(msg.sql);
      if ((stmt as unknown as { readonly?: boolean }).readonly !== true) {
        throw new Error('Statement is not read-only. Aborting.');
      }
      const rows: Array<Record<string, unknown>> = [];
      let truncated = false;
      const iter = stmt.iterate(msg.params);
      try {
        for (const row of iter) {
          rows.push(row as Record<string, unknown>);
          if (rows.length >= msg.maxRows) { truncated = true; break; }
        }
      } finally {
        (iter as unknown as { return?: () => void }).return?.();
      }
      parentPort!.postMessage({
        type: 'result',
        rows,
        truncated,
        durationMs: Date.now() - startedAt,
      });
    } catch (e) {
      parentPort!.postMessage({ type: 'error', error: (e as Error).message });
    } finally {
      try { db?.close(); } catch { /* ignore */ }
    }
  });
}