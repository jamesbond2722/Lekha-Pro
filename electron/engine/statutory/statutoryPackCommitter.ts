/**
 * statutoryPackCommitter.ts
 * ---------------------------------------------------------------------------
 * Split from the original statutoryPackImporter.ts (Batch 4). Preview +
 * commit half. Imports parseStatutoryPack from statutoryPackParser.ts.
 *
 * Public API preserved: `previewImport` and `commitImport` are identical to
 * Batch 4's originals (zero behaviour change).
 * ---------------------------------------------------------------------------
 */
import { randomUUID } from 'node:crypto';
import type { Database as SqliteDatabase } from 'better-sqlite3';
import { parseStatutoryPack } from './statutoryPackParser';
import type {
  StatutoryPackCommitResult,
  StatutoryPackDiffRow,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../../../src/shared/statutoryTypes';

export function previewImport(
  db: SqliteDatabase,
  source: StatutoryPackSource,
  options: StatutoryPackImportOptions,
): StatutoryPackPreview {
  const parsed = parseStatutoryPack(source, options.packKind);
  const warnings = [...parsed.warnings];
  const selectExisting = db.prepare(
    `SELECT rate_bp, cess_bp, is_user_override, description FROM hsn_sac_master WHERE code = ?`,
  );
  const selectTds = db.prepare(
    `SELECT rate_bp_company AS rate_bp, 0 AS cess_bp, is_user_override, section_code AS description
     FROM tds_tcs_user_overrides WHERE section_code = ? AND kind = ?`,
  );
  const isTdsTcs = options.packKind === 'TDS' || options.packKind === 'TCS';
  const diffRows: StatutoryPackDiffRow[] = [];
  let added = 0, updated = 0, skipped = 0, unchanged = 0;

  for (const row of parsed.rows) {
    const existing = isTdsTcs
      ? (selectTds.get(row.key, options.packKind) as Record<string, unknown> | undefined)
      : (selectExisting.get(row.key) as Record<string, unknown> | undefined);
    if (!existing) {
      added++;
      diffRows.push({ key: row.key, description: row.description, rateBp: row.rateBp, status: 'added', previousRateBp: null, isUserOverride: false });
      continue;
    }
    const prevRate = Number(existing.rate_bp ?? 0);
    const isOverride = Number(existing.is_user_override ?? 0) === 1;
    if (isOverride && !options.force) {
      skipped++;
      diffRows.push({ key: row.key, description: row.description, rateBp: row.rateBp, status: 'skippedDueToUserOverride', previousRateBp: prevRate, isUserOverride: true });
      continue;
    }
    if (prevRate === row.rateBp) {
      unchanged++;
      diffRows.push({ key: row.key, description: row.description, rateBp: row.rateBp, status: 'unchanged', previousRateBp: prevRate, isUserOverride: isOverride });
      continue;
    }
    updated++;
    diffRows.push({ key: row.key, description: row.description, rateBp: row.rateBp, status: 'updated', previousRateBp: prevRate, isUserOverride: isOverride });
  }

  return { packKind: options.packKind, sourceName: parsed.sourceName, sourceHash: parsed.sourceHash, added, updated, skippedDueToUserOverride: skipped, unchanged, rows: diffRows, warnings };
}

export function commitImport(
  db: SqliteDatabase,
  source: StatutoryPackSource,
  options: StatutoryPackImportOptions,
): StatutoryPackCommitResult {
  const preview = previewImport(db, source, options);
  const historyId = randomUUID();
  const now = new Date().toISOString();
  const isTdsTcs = options.packKind === 'TDS' || options.packKind === 'TCS';

  const tx = db.transaction(() => {
    if (!isTdsTcs) {
      const parsed = parseStatutoryPack(source, options.packKind);
      const insertNew = db.prepare(
        `INSERT INTO hsn_sac_master
          (code, description, chapter, is_service, rate_bp, cess_bp,
           is_user_override, effective_from, effective_to, source_note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
      );
      const updateRow = db.prepare(
        `UPDATE hsn_sac_master SET description = ?, rate_bp = ?, cess_bp = ?,
           source_note = ?, updated_at = ?
         WHERE code = ? AND (is_user_override = 0 OR ? = 1)`,
      );
      const exists = db.prepare(`SELECT is_user_override FROM hsn_sac_master WHERE code = ?`);
      for (const row of parsed.rows) {
        const chapter = row.chapter ?? (/^99/.test(row.key) ? 99 : parseInt(row.key.slice(0, 2), 10) || 0);
        const prev = exists.get(row.key) as { is_user_override: number } | undefined;
        if (!prev) {
          insertNew.run(row.key, row.description, chapter, row.isService ? 1 : 0, row.rateBp, row.cessBp ?? 0, row.effectiveFrom ?? null, row.effectiveTo ?? null, row.sourceNote ?? null, now);
        } else if (prev.is_user_override === 0 || options.force) {
          updateRow.run(row.description, row.rateBp, row.cessBp ?? 0, row.sourceNote ?? null, now, row.key, options.force ? 1 : 0);
        }
      }
    } else {
      const parsed = parseStatutoryPack(source, options.packKind);
      const upsert = db.prepare(
        `INSERT INTO tds_tcs_user_overrides
          (id, section_code, kind, rate_bp_company, rate_bp_individual, rate_bp_no_pan,
           threshold_single_paise, threshold_annual_paise, notes, is_user_override, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
         ON CONFLICT(section_code, kind) DO UPDATE SET
           rate_bp_company = excluded.rate_bp_company,
           rate_bp_no_pan = excluded.rate_bp_no_pan,
           threshold_single_paise = excluded.threshold_single_paise,
           threshold_annual_paise = excluded.threshold_annual_paise,
           notes = excluded.notes,
           updated_at = excluded.updated_at`,
      );
      for (const row of parsed.rows) {
        upsert.run(`${options.packKind}_${row.key}`, row.key, options.packKind, row.rateBp, row.rateBp ?? null, row.rateBpNoPan ?? null, row.thresholdSinglePaise ?? null, row.thresholdAnnualPaise ?? null, row.sourceNote ?? null, now);
      }
    }
    db.prepare(
      `INSERT INTO statutory_pack_history
         (id, pack_kind, source_name, source_hash, added_count, updated_count,
          skipped_override_count, imported_at, imported_by, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(historyId, options.packKind, preview.sourceName, preview.sourceHash, preview.added, preview.updated, preview.skippedDueToUserOverride, now, options.performedBy, null);
  });

  try {
    tx();
    return { ok: true, packKind: options.packKind, added: preview.added, updated: preview.updated, skippedDueToUserOverride: preview.skippedDueToUserOverride, historyId };
  } catch (e) {
    return { ok: false, packKind: options.packKind, added: 0, updated: 0, skippedDueToUserOverride: 0, historyId, error: (e as Error).message };
  }
}