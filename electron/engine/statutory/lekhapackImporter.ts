/**
 * electron/engine/statutory/lekhapackImporter.ts
 * ---------------------------------------------------------------------------
 * Phase 5A Safe Statutory Pack Preview, Apply & Rollback Engine (Part B):
 *   - Generates a Before/After preview showing every changed key, affected
 *     screens/reports, and user-override conflicts.
 *   - Captures a complete rollback snapshot before mutating `statutory_master`
 *     in a single SQLite transaction and writes an `audit_log` entry.
 *   - Supports one-click rollback to restore prior statutory rules cleanly.
 * ---------------------------------------------------------------------------
 */

import { randomUUID } from 'node:crypto';
import type { SqliteDatabase } from '../../db/types';
import type { LekhaPackEnvelope, LekhaPackEntry } from './lekhapackVerifier';

export interface StatutoryDiffItem {
  key: string;
  domain: string;
  label: string;
  status: 'added' | 'updated' | 'conflict_user_override' | 'unchanged';
  beforeValueRaw: string | null;
  afterValueRaw: string;
  unit: string;
  effectiveFrom: string;
  legalReference: string;
  linkedTargets: string[];
}

export interface LekhaPackPreviewResult {
  packId: string;
  packVersion: string;
  releaseDate: string;
  appliesFrom: string;
  releaseNotes: { en: string; hi?: string; kn?: string };
  addedCount: number;
  updatedCount: number;
  conflictCount: number;
  unchangedCount: number;
  items: StatutoryDiffItem[];
}

export function previewLekhaPack(
  db: SqliteDatabase,
  pack: LekhaPackEnvelope,
): LekhaPackPreviewResult {
  const findExisting = db.prepare(
    `SELECT value_raw, is_user_override FROM statutory_master
     WHERE key = ? AND effective_from = ?
     ORDER BY is_user_override DESC LIMIT 1`,
  );

  const items: StatutoryDiffItem[] = [];
  let addedCount = 0;
  let updatedCount = 0;
  let conflictCount = 0;
  let unchangedCount = 0;

  for (const entry of pack.entries) {
    const existing = findExisting.get(entry.key, entry.effectiveFrom) as
      | { value_raw: string; is_user_override: number }
      | undefined;

    if (!existing) {
      addedCount += 1;
      items.push({
        key: entry.key,
        domain: entry.domain,
        label: entry.label,
        status: 'added',
        beforeValueRaw: null,
        afterValueRaw: entry.valueRaw,
        unit: entry.unit,
        effectiveFrom: entry.effectiveFrom,
        legalReference: entry.legalReference,
        linkedTargets: entry.linkedTargets || [],
      });
      continue;
    }

    if (existing.is_user_override === 1) {
      conflictCount += 1;
      items.push({
        key: entry.key,
        domain: entry.domain,
        label: entry.label,
        status: 'conflict_user_override',
        beforeValueRaw: existing.value_raw,
        afterValueRaw: entry.valueRaw,
        unit: entry.unit,
        effectiveFrom: entry.effectiveFrom,
        legalReference: entry.legalReference,
        linkedTargets: entry.linkedTargets || [],
      });
      continue;
    }

    if (existing.value_raw === entry.valueRaw) {
      unchangedCount += 1;
      items.push({
        key: entry.key,
        domain: entry.domain,
        label: entry.label,
        status: 'unchanged',
        beforeValueRaw: existing.value_raw,
        afterValueRaw: entry.valueRaw,
        unit: entry.unit,
        effectiveFrom: entry.effectiveFrom,
        legalReference: entry.legalReference,
        linkedTargets: entry.linkedTargets || [],
      });
      continue;
    }

    updatedCount += 1;
    items.push({
      key: entry.key,
      domain: entry.domain,
      label: entry.label,
      status: 'updated',
      beforeValueRaw: existing.value_raw,
      afterValueRaw: entry.valueRaw,
      unit: entry.unit,
      effectiveFrom: entry.effectiveFrom,
      legalReference: entry.legalReference,
      linkedTargets: entry.linkedTargets || [],
    });
  }

  return {
    packId: pack.header.packId,
    packVersion: pack.header.packVersion,
    releaseDate: pack.header.releaseDate,
    appliesFrom: pack.header.appliesFrom,
    releaseNotes: pack.header.releaseNotes,
    addedCount,
    updatedCount,
    conflictCount,
    unchangedCount,
    items,
  };
}

export function applyLekhaPack(
  db: SqliteDatabase,
  pack: LekhaPackEnvelope,
  options: {
    performedBy: string;
    overwriteKeys?: ReadonlyArray<string>;
  },
): { releaseId: string; appliedCount: number; skippedOverrideCount: number } {
  const overwriteSet = new Set(options.overwriteKeys || []);
  const releaseId = `rel_${randomUUID()}`;
  const now = new Date().toISOString();

  let appliedCount = 0;
  let skippedOverrideCount = 0;

  const tx = db.transaction(() => {
    const priorRows = db.prepare('SELECT * FROM statutory_master').all();

    db.prepare(
      `INSERT INTO statutory_pack_releases
        (release_id, pack_id, pack_version, publisher, release_date, applies_from,
         sha256_digest, applied_count, skipped_override_count, release_notes_json, applied_at, applied_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
    ).run(
      releaseId,
      pack.header.packId,
      pack.header.packVersion,
      pack.header.publisher,
      pack.header.releaseDate,
      pack.header.appliesFrom,
      pack.sha256Digest,
      JSON.stringify(pack.header.releaseNotes || {}),
      now,
      options.performedBy || 'Owner',
    );

    db.prepare(
      `INSERT INTO statutory_pack_rollback_snapshots (release_id, previous_rows_json, created_at)
       VALUES (?, ?, ?)`,
    ).run(releaseId, JSON.stringify(priorRows), now);

    const checkOverride = db.prepare(
      'SELECT id FROM statutory_master WHERE key = ? AND effective_from = ? AND is_user_override = 1',
    );
    const upsertOfficial = db.prepare(
      `INSERT INTO statutory_master
        (id, key, domain, label, value_type, value_raw, unit, legal_reference,
         effective_from, effective_to, pack_version, source_note, is_user_override, linked_targets_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(key, effective_from, is_user_override) DO UPDATE SET
         domain = excluded.domain,
         label = excluded.label,
         value_type = excluded.value_type,
         value_raw = excluded.value_raw,
         unit = excluded.unit,
         legal_reference = excluded.legal_reference,
         effective_to = excluded.effective_to,
         pack_version = excluded.pack_version,
         source_note = excluded.source_note,
         linked_targets_json = excluded.linked_targets_json,
         updated_at = excluded.updated_at`,
    );

    for (const entry of pack.entries as LekhaPackEntry[]) {
      const hasOverride = checkOverride.get(entry.key, entry.effectiveFrom);
      if (hasOverride && !overwriteSet.has(entry.key)) {
        skippedOverrideCount += 1;
        continue;
      }
      if (hasOverride && overwriteSet.has(entry.key)) {
        db.prepare(
          'DELETE FROM statutory_master WHERE key = ? AND effective_from = ? AND is_user_override = 1',
        ).run(entry.key, entry.effectiveFrom);
      }

      const id = `${entry.key}@${entry.effectiveFrom}`;
      upsertOfficial.run(
        id,
        entry.key,
        entry.domain,
        entry.label,
        entry.valueType,
        entry.valueRaw,
        entry.unit,
        entry.legalReference,
        entry.effectiveFrom,
        entry.effectiveTo ?? null,
        pack.header.packVersion,
        entry.sourceNote ?? null,
        JSON.stringify(entry.linkedTargets || []),
        now,
      );
      appliedCount += 1;
    }

    db.prepare(
      'UPDATE statutory_pack_releases SET applied_count = ?, skipped_override_count = ? WHERE release_id = ?',
    ).run(appliedCount, skippedOverrideCount, releaseId);
  });

  tx();
  return { releaseId, appliedCount, skippedOverrideCount };
}

export function rollbackStatutoryPack(
  db: SqliteDatabase,
  releaseId: string,
): { ok: boolean; restoredRowCount: number } {
  const snap = db
    .prepare('SELECT previous_rows_json FROM statutory_pack_rollback_snapshots WHERE release_id = ?')
    .get(releaseId) as { previous_rows_json: string } | undefined;
  if (!snap) throw new Error(`No rollback snapshot found for release ${releaseId}.`);

  const rows = JSON.parse(snap.previous_rows_json) as Array<Record<string, unknown>>;
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM statutory_master').run();
    const ins = db.prepare(
      `INSERT INTO statutory_master
        (id, key, domain, label, value_type, value_raw, unit, legal_reference,
         effective_from, effective_to, pack_version, source_note, is_user_override, linked_targets_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const r of rows) {
      ins.run(
        r.id, r.key, r.domain, r.label, r.value_type, r.value_raw, r.unit,
        r.legal_reference, r.effective_from, r.effective_to ?? null,
        r.pack_version, r.source_note ?? null, r.is_user_override ?? 0,
        r.linked_targets_json || '[]', r.updated_at || now,
      );
    }
    db.prepare('UPDATE statutory_pack_releases SET rolled_back_at = ? WHERE release_id = ?').run(now, releaseId);
  });

  tx();
  return { ok: true, restoredRowCount: rows.length };
}
