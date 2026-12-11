/**
 * gstr2bImportsHandlers.ts
 * ---------------------------------------------------------------------------
 * Handlers for the gstr2b_imports table added in migration 041.
 * Tracks every GSTR-2B file that was imported (audit trail + dedupe by hash).
 *
 * Contract:
 *  - saveImport is idempotent on source_hash: re-uploading the same file
 *    produces a no-op insert and returns the existing row.
 *  - listImports is ordered by imported_at DESC.
 * ---------------------------------------------------------------------------
 */
import type { Database as SqliteDatabase } from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

export interface Gstr2bImportRow {
  id: string;
  filingPeriod: string;
  gstin: string;
  generatedOn: string | null;
  sourceHash: string;
  sourceName: string;
  recordCount: number;
  importedAt: string;
  importedBy: string | null;
  notes: string | null;
}

export interface SaveImportParams {
  filingPeriod: string;
  gstin: string;
  generatedOn: string | null;
  sourceHash: string;
  sourceName: string;
  recordCount: number;
  importedBy: string;
  notes?: string | null;
}

function rowToImport(r: Record<string, unknown>): Gstr2bImportRow {
  return {
    id: String(r.id),
    filingPeriod: String(r.filing_period),
    gstin: String(r.gstin),
    generatedOn: (r.generated_on as string | null) ?? null,
    sourceHash: String(r.source_hash),
    sourceName: String(r.source_name),
    recordCount: Number(r.record_count ?? 0),
    importedAt: String(r.imported_at),
    importedBy: (r.imported_by as string | null) ?? null,
    notes: (r.notes as string | null) ?? null,
  };
}

export function listImports(db: SqliteDatabase, filingPeriod?: string): Gstr2bImportRow[] {
  const sql = filingPeriod
    ? `SELECT * FROM gstr2b_imports WHERE filing_period = ? ORDER BY imported_at DESC`
    : `SELECT * FROM gstr2b_imports ORDER BY imported_at DESC`;
  const rows = (filingPeriod
    ? db.prepare(sql).all(filingPeriod)
    : db.prepare(sql).all()) as Array<Record<string, unknown>>;
  return rows.map(rowToImport);
}

export function getImport(db: SqliteDatabase, id: string): Gstr2bImportRow | null {
  const r = db.prepare(`SELECT * FROM gstr2b_imports WHERE id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return r ? rowToImport(r) : null;
}

export function saveImport(
  db: SqliteDatabase,
  p: SaveImportParams,
): { ok: true; row: Gstr2bImportRow; wasExisting: boolean } | { ok: false; error: string } {
  // Idempotency by (gstin, filing_period, source_hash).
  const existing = db
    .prepare(
      `SELECT * FROM gstr2b_imports
        WHERE gstin = ? AND filing_period = ? AND source_hash = ?`,
    )
    .get(p.gstin, p.filingPeriod, p.sourceHash) as Record<string, unknown> | undefined;

  if (existing) {
    return { ok: true, row: rowToImport(existing), wasExisting: true };
  }

  const id = `g2b_${randomUUID()}`;
  const now = new Date().toISOString();
  try {
    db.prepare(
      `INSERT INTO gstr2b_imports
         (id, filing_period, gstin, generated_on, source_hash, source_name,
          record_count, imported_at, imported_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id, p.filingPeriod, p.gstin, p.generatedOn, p.sourceHash, p.sourceName,
      p.recordCount, now, p.importedBy, p.notes ?? null,
    );
    const row = getImport(db, id);
    if (!row) return { ok: false, error: 'Insert succeeded but row not found.' };
    return { ok: true, row, wasExisting: false };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}