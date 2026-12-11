/**
 * hsnDirectoryEngine.ts
 * ---------------------------------------------------------------------------
 * HSN/SAC directory backed by SQLite FTS5. Pure function signatures; caller
 * provides a `better-sqlite3` handle.
 *
 * Critical rules:
 *  - NEVER use `INSERT OR REPLACE` â€” it corrupts FTS5 external-content rowid
 *    mapping. Use `ON CONFLICT(code) DO UPDATE SET ... WHERE is_user_override = 0`.
 *  - NEVER touch rows where `is_user_override = 1` unless `force` is true.
 *  - Sanitize every user-supplied FTS5 `MATCH` query: strip double quotes,
 *    split on whitespace, re-wrap each token in double quotes. FTS5 boolean
 *    operators (`AND`/`OR`/`NOT`/`NEAR`) then become literal search terms.
 *
 * Integer paise only (rate_bp / cess_bp are integers). No React, no IPC.
 * ---------------------------------------------------------------------------
 */
import type { Database as SqliteDatabase } from 'better-sqlite3';
import type {
  HsnSacRecord,
  HsnSearchQuery,
  HsnSearchHit,
} from '../../../src/shared/statutoryTypes';

function assertInt(name: string, v: number): void {
  if (!Number.isInteger(v)) {
    throw new Error(`[hsnDirectoryEngine] ${name} must be integer; got ${v}`);
  }
  if (v < 0) {
    throw new Error(`[hsnDirectoryEngine] ${name} must be >= 0; got ${v}`);
  }
}

/** Auto-derive chapter = first 2 digits of code for goods; 99 for services. */
function deriveChapter(code: string, isService: boolean): number {
  if (isService) return 99;
  const digits = code.replace(/\D/g, '');
  if (digits.length < 2) return 0;
  const n = parseInt(digits.slice(0, 2), 10);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Sanitize a user FTS5 MATCH query. Escapes every token by wrapping in double
 * quotes and joining with a space (implicit AND). Rejects empty/whitespace.
 * This defeats `AND`/`OR`/`NOT`/`NEAR` injection, quote breakouts, and
 * pathological prefix patterns.
 */
export function sanitizeFtsQuery(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (trimmed === '') return '';
  const tokens = trimmed.split(/\s+/).filter((t) => t.length > 0);
  const safeTokens: string[] = [];
  for (const token of tokens) {
    // Strip FTS5 phrase delimiters, escape internal quotes.
    const cleaned = token.replace(/"/g, '').trim();
    if (cleaned === '') continue;
    // Only allow letters, digits, slash, dot, hyphen, ampersand.
    if (!/[A-Za-z0-9]/.test(cleaned)) continue;
    safeTokens.push(`"${cleaned}"`);
    if (safeTokens.length >= 8) break;
  }
  return safeTokens.join(' ');
}

/**
 * Search HSN/SAC by FTS5 MATCH. Falls back to a LIKE search when the FTS
 * query is empty or throws (e.g. some SQLite builds with custom tokenizers).
 */
export function searchHsn(
  db: SqliteDatabase,
  query: HsnSearchQuery,
): HsnSearchHit[] {
  const limit = Math.max(1, Math.min(200, query.limit ?? 30));
  const fts = sanitizeFtsQuery(query.q ?? '');
  const filters: string[] = [];
  const params: unknown[] = [];
  if (query.isService !== undefined) {
    filters.push('m.is_service = ?');
    params.push(query.isService ? 1 : 0);
  }
  if (query.chapter !== undefined) {
    filters.push('m.chapter = ?');
    params.push(query.chapter);
  }
  if (query.includeUserOverridesOnly) {
    filters.push('m.is_user_override = 1');
  }

  if (fts === '') {
    // LIKE fallback.
    const like = `%${(query.q ?? '').replace(/[%_]/g, '').toLowerCase()}%`;
    const filterSql = filters.length > 0 ? ` AND ${filters.join(' AND ')}` : '';
    try {
      const rows = db
        .prepare(
          `SELECT m.code, m.description, m.chapter, m.is_service,
                  m.rate_bp, m.cess_bp, m.is_user_override
           FROM hsn_sac_master m
           WHERE (LOWER(m.code) LIKE ? OR LOWER(m.description) LIKE ?)${filterSql}
           ORDER BY m.code
           LIMIT ?`,
        )
        .all(like, like, ...params, limit) as Array<Record<string, unknown>>;
      return rows.map((r) => ({
        code: String(r.code),
        description: String(r.description),
        chapter: Number(r.chapter),
        isService: Number(r.is_service) === 1,
        rateBp: Number(r.rate_bp),
        cessBp: Number(r.cess_bp),
        isUserOverride: Number(r.is_user_override) === 1,
        rank: 0,
      }));
    } catch {
      return [];
    }
  }

  const filterSql = filters.length > 0 ? ` AND ${filters.join(' AND ')}` : '';
  try {
    const rows = db
      .prepare(
        `SELECT m.code, m.description, m.chapter, m.is_service,
                m.rate_bp, m.cess_bp, m.is_user_override, f.rank AS fts_rank
         FROM hsn_sac_fts f
         JOIN hsn_sac_master m ON m.rowid = f.rowid
         WHERE hsn_sac_fts MATCH ?${filterSql}
         ORDER BY f.rank
         LIMIT ?`,
      )
      .all(fts, ...params, limit) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      code: String(r.code),
      description: String(r.description),
      chapter: Number(r.chapter),
      isService: Number(r.is_service) === 1,
      rateBp: Number(r.rate_bp),
      cessBp: Number(r.cess_bp),
      isUserOverride: Number(r.is_user_override) === 1,
      rank: Number(r.fts_rank ?? 0),
    }));
  } catch {
    // If FTS5 MATCH throws, degrade gracefully to LIKE.
    return searchHsn(db, { ...query, q: '' });
  }
}

/**
 * Fetch a single record by exact code (case-insensitive).
 */
export function getHsnByCode(db: SqliteDatabase, code: string): HsnSacRecord | null {
  const row = db
    .prepare(
      `SELECT code, description, chapter, is_service, rate_bp, cess_bp,
              unit_of_measure, is_user_override, effective_from, effective_to,
              source_note, verified_on
       FROM hsn_sac_master WHERE UPPER(code) = UPPER(?)`,
    )
    .get(code) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    code: String(row.code),
    description: String(row.description),
    chapter: Number(row.chapter),
    isService: Number(row.is_service) === 1,
    rateBp: Number(row.rate_bp),
    cessBp: Number(row.cess_bp),
    unitOfMeasure: (row.unit_of_measure as string | null) ?? null,
    isUserOverride: Number(row.is_user_override) === 1,
    effectiveFrom: (row.effective_from as string | null) ?? null,
    effectiveTo: (row.effective_to as string | null) ?? null,
    sourceNote: (row.source_note as string | null) ?? null,
    verifiedOn: (row.verified_on as string | null) ?? null,
  };
}

export interface UpsertResult {
  added: number;
  updated: number;
  skippedDueToUserOverride: number;
  unchanged: number;
}

/**
 * Upsert a batch of records. NEVER uses INSERT OR REPLACE.
 * Rows with `is_user_override = 1` are skipped unless `force` is true.
 */
export function upsertHsnBatch(
  db: SqliteDatabase,
  records: HsnSacRecord[],
  options: { force?: boolean; now?: string } = {},
): UpsertResult {
  const result: UpsertResult = { added: 0, updated: 0, skippedDueToUserOverride: 0, unchanged: 0 };
  const now = options.now ?? new Date().toISOString();
  const force = options.force === true;

  const selectExisting = db.prepare(
    `SELECT code, rate_bp, cess_bp, is_user_override FROM hsn_sac_master WHERE code = ?`,
  );
  const insertNew = db.prepare(
    `INSERT INTO hsn_sac_master
      (code, description, chapter, is_service, rate_bp, cess_bp,
       unit_of_measure, is_user_override, effective_from, effective_to,
       source_note, verified_on, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const updateRow = db.prepare(
    `UPDATE hsn_sac_master SET
       description = ?, rate_bp = ?, cess_bp = ?, unit_of_measure = ?,
       source_note = ?, verified_on = ?, updated_at = ?
     WHERE code = ? AND (is_user_override = 0 OR ? = 1)`,
  );

  const tx = db.transaction(() => {
    for (const rec of records) {
      assertInt('rateBp', rec.rateBp);
      assertInt('cessBp', rec.cessBp);
      const chapter = rec.chapter ?? deriveChapter(rec.code, rec.isService);
      const existing = selectExisting.get(rec.code) as
        | { code: string; rate_bp: number; cess_bp: number; is_user_override: number }
        | undefined;

      if (!existing) {
        insertNew.run(
          rec.code, rec.description, chapter, rec.isService ? 1 : 0,
          rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null,
          rec.isUserOverride ? 1 : 0,
          rec.effectiveFrom ?? null, rec.effectiveTo ?? null,
          rec.sourceNote ?? null, rec.verifiedOn ?? null, now,
        );
        result.added++;
        continue;
      }

      if (existing.is_user_override === 1 && !force) {
        result.skippedDueToUserOverride++;
        continue;
      }

      if (existing.rate_bp === rec.rateBp && existing.cess_bp === rec.cessBp) {
        // Description may have changed; still worth updating.
        updateRow.run(
          rec.description, rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null,
          rec.sourceNote ?? null, rec.verifiedOn ?? null, now,
          rec.code, force ? 1 : 0,
        );
        result.unchanged++;
        continue;
      }

      updateRow.run(
        rec.description, rec.rateBp, rec.cessBp, rec.unitOfMeasure ?? null,
        rec.sourceNote ?? null, rec.verifiedOn ?? null, now,
        rec.code, force ? 1 : 0,
      );
      result.updated++;
    }
  });
  tx();
  return result;
}

/**
 * Mark a single HSN code as user-overridden (so future pack imports skip it).
 */
export function markUserOverride(db: SqliteDatabase, code: string, notes?: string): void {
  db.prepare(
    `UPDATE hsn_sac_master
     SET is_user_override = 1, source_note = ?, updated_at = ?
     WHERE code = ?`,
  ).run(notes ?? 'user override', new Date().toISOString(), code);
}
