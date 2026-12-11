import { parentPort } from 'node:worker_threads';
import Database from 'better-sqlite3';
import { guardSql } from './pluginSqlGuard';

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
  return (
    m.type === 'run' &&
    typeof m.dbPath === 'string' &&
    typeof m.sql === 'string' &&
    typeof m.maxRows === 'number'
  );
}

// Neutralize network globals inside the worker thread
try {
  Object.defineProperty(globalThis, 'fetch', { value: undefined, writable: false, configurable: false });
} catch {
  // ignore if non-configurable
}

if (parentPort) {
  parentPort.on('message', (msg: unknown) => {
    if (!isRunMessage(msg)) {
      parentPort!.postMessage({ type: 'error', error: 'Invalid worker message.' });
      return;
    }
    const guard = guardSql(msg.sql);
    if (!guard.ok) {
      parentPort!.postMessage({
        type: 'error',
        error: `Worker SQL guard rejected query: ${guard.issues.map((i) => i.code).join(', ')}`,
      });
      return;
    }

    const startedAt = Date.now();
    let db: Database.Database | null = null;
    try {
      db = new Database(msg.dbPath, { readonly: true, fileMustExist: true });
      db.pragma('query_only = ON');
      db.pragma('trusted_schema = OFF');
      db.pragma('busy_timeout = 1000');

      const stmt = db.prepare(msg.sql);
      if ((stmt as unknown as { readonly?: boolean }).readonly !== true) {
        throw new Error('Statement is not read-only. Aborting.');
      }
      const rows: Array<Record<string, unknown>> = [];
      let truncated = false;
      const safeMaxRows = Math.max(1, Math.min(5000, Math.floor(msg.maxRows)));
      const iter = stmt.iterate(msg.params);
      try {
        for (const row of iter) {
          rows.push(row as Record<string, unknown>);
          if (rows.length >= safeMaxRows) {
            truncated = true;
            break;
          }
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
      try {
        db?.close();
      } catch (closeErr) {
        console.warn('[pluginRunnerWorker] DB close warning:', closeErr instanceof Error ? closeErr.message : String(closeErr));
      }
    }
  });
}
