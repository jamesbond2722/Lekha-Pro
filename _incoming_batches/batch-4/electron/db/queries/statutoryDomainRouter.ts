/**
 * statutoryDomainRouter.ts
 * ---------------------------------------------------------------------------
 * Isolated query router for Batch 4 statutory queries. Never touches
 * `gstDomainRouter.ts` (per spec Â§3.12). Antigravity wires this into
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
import type { Database as SqliteDatabase } from 'better-sqlite3';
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
 * loudly â€” Batch 4 does not silently swallow misrouted queries.
 */
export function executeStatutoryDomainQuery(
  ctx: StatutoryRouterContext,
  queryName: string,
  params?: unknown,
): unknown {
  const { db } = ctx;
  switch (queryName) {
    case 'hsnSearch': {
      const p = (params ?? {}) as HsnSearchQuery;
      return searchHsn(db, p);
    }
    case 'hsnGetByCode': {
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
