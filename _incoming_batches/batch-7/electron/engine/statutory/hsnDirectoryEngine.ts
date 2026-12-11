/**
 * hsnDirectoryEngine.ts
 * ---------------------------------------------------------------------------
 * Batch 7 revision.
 *
 *  1. `sanitizeFtsQuery` now appends `*` to the last token (prefix match),
 *     so "lapt" matches "laptop", "laptops", etc. This is the standard FTS5
 *     prefix-search syntax. Intermediate tokens remain exact (AND).
 *  2. `searchHsn` query now filters `code` OR `description` (the FTS5 index
 *     covers both, and MATCH already applies to both â€” no query change).
 *  3. VACUUM desync is handled by migration 041 (INTEGER PRIMARY KEY).
 *
 * Public API unchanged.
 * ---------------------------------------------------------------------------
 */
import type { Database as SqliteDatabase } from 'better-sqlite3';
import type { HsnSacRecord, HsnSearchQuery, HsnSearchHit } from '../../../src/shared/statutoryTypes';

function assertInt(name: string, v: number): void {
  if (!Number.isInteger(v)) throw new Error(`[hsnDirectoryEngine] ${name} must be integer; got ${v}`);
  if (v < 0) throw new Error(`[hsnDirectoryEngine] ${name} must be >= 0; got ${v}`);
}

function deriveChapter(code: string, isService: boolean): number {
  if (isService) return 99;
  const digits = code.replace(/\D/g, '');
  if (digits.length < 2) return 0;
  const n = parseInt(digits.slice(0, 2), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Sanitize an FTS5 MATCH query. Last token gets a `*` suffix so auto-suggest
 * works while typing. Each token is wrapped in double quotes so boolean
 * operators (AND/OR/NOT/NEAR) become literals.
 */
export function sanitizeFtsQuery(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (trimmed === '') return '';
  const tokens = trimmed.split(/\s+/).filter((t) => t.length > 0);
  const safe: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const cleaned = tokens[i].replace(/"/g, '').trim();
    if (cleaned === '') continue;
    if (!/[A-Za-z0-9]/.test(cleaned)) continue;
    const isLast = i === tokens.length - 1;
    safe.push(isLast ? `"${cleaned}"*` : `"${cleaned}"`);
    if (safe.length >= 8) break;
  }
  return safe.join(' ');
}

export function searchHsn(db: SqliteDatabase, query: HsnSearchQuery): HsnSearchHit[] {
  const limit = Math.max(1, Math.min(200, query.limit ?? 30));
  const fts = sanitizeFtsQuery(query.q ?? '');
  const filters: string[] = [];
  const params: unknown[] = [];
  if (query.isService !== undefined) { filters.push('m.is_service = ?'); params.push(query.isService ? 1 : 0); }
  if (query.chapter !== undefined) { filters.push('m.chapter = ?'); params.push(query.chapter); }
  if (query.includeUserOverridesOnly) filters.push('m.is_user_override = 1');
  const filterSql = filters.length > 0 ? ` AND ${filters.join(' AND ')}` : '';

  if (fts === '') {
    const like = `%${(query.q ?? '').replace(/[%_]/g, '').toLowerCase()}%`;
    try {
      const rows = db.prepare(
        `SELECT code, description, chapter, is_service, rate_bp, cess_bp, is_user_override
         FROM hsn_sac_master m
         WHERE (LOWER(m.code) LIKE ? OR LOWER(m.description) LIKE ?)${filterSql}
         ORDER BY m.code LIMIT ?`,
      ).all(like, like, ...params, limit) as Array<Record<string, unknown>>;
      return rows.map((r) => ({
        code: String(r.code), description: String(r.description), chapter: Number(r.chapter),
        isService: Number(r.is_service) === 1, rateBp: Number(r.rate_bp), cessBp: Number(r.cess_bp),
        isUserOverride: Number(r.is_user_override) === 1, rank: 0,
      }));
    } catch { return []; }
  }

  try {
    const rows = db.prepare(
      `SELECT m.code, m.description, m.chapter, m.is_service, m.rate_bp, m.cess_bp,
              m.is_user_override, f.rank AS fts_rank
       FROM hsn_sac_fts f
       JOIN hsn_sac_master m ON m.rowid = f.rowid
       WHERE hsn_sac_fts MATCH ?${filterSql}
       ORDER BY f.rank LIMIT ?`,
    ).all(fts, ...params, limit) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      code: String(r.code), description: String(r.description), chapter: Number(r.chapter),
      isService: Number(r.is_service) === 1, rateBp: Number(r.rate_bp), cessBp: Number(r.cess_bp),
      isUserOverride: Number(r.is_user_override) === 1, rank: Number(r.fts_rank ?? 0),
    }));
  } catch {
    return searchHsn(db, { ...query, q: '' });
  }
}

export function getHsnByCode(db: SqliteDatabase, code: string): HsnSacRecord | null {
  const row = db.prepare(
    `SELECT code, description, chapter, is_service, rate_bp, cess_bp,
            unit_of_measure, is_user_override, effective_from, effective_to,
            source_note, verified_on
     FROM hsn_sac_master WHERE UPPER(code) = UPPER(?)`,
  ).get(code) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    code: String(row.code), description: String(row.description), chapter: Number(row.chapter),
    isService: Number(row.is_service) === 1, rateBp: Number(row.rate_bp), cessBp: Number(row.cess_bp),
    unitOfMeasure: (row.unit_of_measure as string | null) ?? null,
    isUserOverride: Number(row.is_user_override) === 1,
    effectiveFrom: (row.effective_from as string | null) ?? null,
    effectiveTo: (row.effective_to as string | null) ?? null,
    sourceNote: (row.source_note as string | null) ?? null,
    verifiedOn: (row.verified_on as string | null) ?? null,
  };
}

export interface UpsertResult {
  added: number; updated: number; skippedDueToUserOverride: number; unchanged: number;
}

export function upsertHsnBatch(
  db: SqliteDatabase,
  records: HsnSacRecord[],
  options: { force?: boolean; now?: string } = {},
): UpsertResult {
  const result: UpsertResult = { added: 0, updated: 0, skippedDueToUserOverride: 0, unchanged: 0 };
  const now = options.now ?? new Date().toISOString();
  const force = options.force === true;
  const selectExisting = db.prepare(`SELECT code, rate_bp, cess_bp, is_user_override FROM hsn_sac_master WHERE code = ?`);
  const insertNew = db.prepare(
    `INSERT INTO hsn_sac_master
      (code, description, chapter, is_service, rate_bp, cess_bp, unit_of_measure,
       is_user_override, effective_from, effective_to, source_note, verified_on, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const updateRow = db.prepare(
    `UPDATE hsn_sac_master SET description = ?, rate_bp = ?, cess_bp = ?,
       unit_of_measure = ?, source_note = ?, verified_on = ?, updated_at = ?
     WHERE code = ? AND (is_user_override = 0 OR ? = 1)`,
  );
  const tx = db.transaction(() => {
    for (const rec of records) {
      assertInt('rateBp', rec.rateBp);
      assertInt('cessBp', rec.cessBp);
      const chapter = rec.chapter ?? deriveChapter(rec.code, rec.isService);
      const existing = selectExisting.get(rec.code) as { rate_bp: number; cess_bp: number; is_user_override: number } | undefined;
      if (!existing) {
        insertNew.run(rec.code, rec.description, chapter, rec.isService ? 1 : 0, rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null, rec.isUserOverride ? 1 : 0, rec.effectiveFrom ?? null, rec.effectiveTo ?? null, rec.sourceNote ?? null, rec.verifiedOn ?? null, now);
        result.added++; continue;
      }
      if (existing.is_user_override === 1 && !force) { result.skippedDueToUserOverride++; continue; }
      if (existing.rate_bp === rec.rateBp && existing.cess_bp === rec.cessBp) {
        updateRow.run(rec.description, rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null, rec.sourceNote ?? null, rec.verifiedOn ?? null, now, rec.code, force ? 1 : 0);
        result.unchanged++; continue;
      }
      updateRow.run(rec.description, rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null, rec.sourceNote ?? null, rec.verifiedOn ?? null, now, rec.code, force ? 1 : 0);
      result.updated++;
    }
  });
  tx();
  return result;
}

export function markUserOverride(db: SqliteDatabase, code: string, notes?: string): void {
  db.prepare(
    `UPDATE hsn_sac_master SET is_user_override = 1, source_note = ?, updated_at = ? WHERE code = ?`,
  ).run(notes ?? 'user override', new Date().toISOString(), code);
}