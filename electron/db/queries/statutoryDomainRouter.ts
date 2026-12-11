/**
 * statutoryDomainRouter.ts
 * ---------------------------------------------------------------------------
 * Isolated query router for Batch 4 statutory queries. Never touches
 * `gstDomainRouter.ts` (per spec Sec 3.12). Antigravity wires this into
 * `ipcHandlers.ts` next to the existing routers.
 *
 * Query names handled:
 *   hsnSearch               (read)
 *   hsnGetByCode            (read)
 *   hsnUpsertMany           (write, batch)
 *   hsnMarkOverride         (write)
 *   statutoryPackPreview    (read)
 *   statutoryPackCommit     (write, atomic)
 *   statutoryPackHistory    (read)
 * ---------------------------------------------------------------------------
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Database as SqliteDatabase } from 'better-sqlite3';
import { getAssetPath } from '../assetPaths';
import {
  searchHsn,
  getHsnByCode,
  upsertHsnBatch,
  markUserOverride,
} from '../../engine/statutory/hsnDirectoryEngine';
import {
  previewImport,
  commitImport,
} from '../../engine/statutory/statutoryPackImporter';
import type {
  HsnSacRecord,
  HsnSearchQuery,
  StatutoryPackImportOptions,
  StatutoryPackSource,
} from '../../../src/shared/statutoryTypes';

export interface StatutoryRouterContext {
  db: SqliteDatabase;
  performedBy: string;
}

/**
 * Dispatch a statutory domain query. Throws for unknown names so tests fail
 * loudly  -  Batch 4 does not silently swallow misrouted queries.
 */
function ensureHsnSeeded(db: SqliteDatabase): void {
  try {
    const row = db.prepare('SELECT COUNT(*) AS cnt FROM hsn_sac_master').get() as { cnt: number } | undefined;
    if (row && row.cnt > 0) return;
    const seedPath = path.join(getAssetPath('templates'), 'gst', 'hsn_sac_seed.json');
    if (!fs.existsSync(seedPath)) return;
    const records = JSON.parse(fs.readFileSync(seedPath, 'utf8')) as HsnSacRecord[];
    if (Array.isArray(records) && records.length > 0) {
      upsertHsnBatch(db, records, { force: false });
    }
  } catch (err) {
    console.warn('[statutoryDomainRouter] HSN seed skipped:', err instanceof Error ? err.message : String(err));
  }
}

export function executeStatutoryDomainQuery(
  ctx: StatutoryRouterContext,
  queryName: string,
  params?: unknown,
): unknown {
  const { db } = ctx;
  switch (queryName) {
    case 'hsnSearch': {
      ensureHsnSeeded(db);
      const p = (params ?? {}) as HsnSearchQuery;
      return searchHsn(db, p);
    }
    case 'hsnGetByCode': {
      ensureHsnSeeded(db);
      const p = (params ?? {}) as { code: string };
      return getHsnByCode(db, p.code);
    }
    case 'hsnUpsertMany': {
      const p = (params ?? {}) as { records: HsnSacRecord[]; force?: boolean };
      return upsertHsnBatch(db, p.records, { force: p.force === true });
    }
    case 'hsnMarkOverride': {
      const p = (params ?? {}) as { code: string; notes?: string };
      markUserOverride(db, p.code, p.notes);
      return { ok: true };
    }
    case 'statutoryPackPreview': {
      const p = (params ?? {}) as {
        source: StatutoryPackSource;
        options: StatutoryPackImportOptions;
      };
      return previewImport(db, p.source, { ...p.options, performedBy: ctx.performedBy });
    }
    case 'statutoryPackCommit': {
      const p = (params ?? {}) as {
        source: StatutoryPackSource;
        options: StatutoryPackImportOptions;
      };
      return commitImport(db, p.source, { ...p.options, performedBy: ctx.performedBy });
    }
    case 'statutoryPackHistory': {
      const p = (params ?? {}) as { packKind?: string; limit?: number };
      const limit = Math.max(1, Math.min(500, p.limit ?? 100));
      if (p.packKind) {
        return db.prepare(
          `SELECT * FROM statutory_pack_history WHERE pack_kind = ?
           ORDER BY imported_at DESC LIMIT ?`,
        ).all(p.packKind, limit);
      }
      return db.prepare(
        `SELECT * FROM statutory_pack_history ORDER BY imported_at DESC LIMIT ?`,
      ).all(limit);
    }
    default:
      throw new Error(`[statutoryDomainRouter] Unknown query name: ${queryName}`);
  }
}
