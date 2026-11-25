/**
 * LekhaPro: tidy up a company that was created with an older, longer chart.
 *
 * Two jobs, both previewed before anything changes:
 *  1. Move a bracketed suffix out of a ledger name and into its Alias field
 *     ("TDS on Contractors (194C)" becomes "TDS on Contractors", alias 194C).
 *  2. Offer ledgers that have never been used, so the extra ones from an old
 *     chart can be removed without touching the working chart.
 *
 * Every change writes an audit row. Nothing is renamed or removed silently.
 * Rule: Strictly < 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../types';
import { getAssetPath } from '../assetPaths';
import { withAudit } from '../../engine/audit/withAudit';
import { deleteLedgerQuery, getLedgerByIdQuery } from './ledgerQueries';

export interface LedgerRename {
  id: string;
  from: string;
  to: string;
  alias: string;
}

export interface LedgerSkip {
  name: string;
  reason: string;
}

export interface RenamePlan {
  renames: LedgerRename[];
  skipped: LedgerSkip[];
}

export interface UnusedLedger {
  id: string;
  name: string;
  groupName: string;
}

interface LedgerNameRow {
  id: string;
  name: string;
  alias: string | null;
}

/** Groups that are never offered for removal, whatever their balance. */
const PROTECTED_GROUP_PATTERN = /capital|drawing|reserve|duties|tax|cash|bank/i;

const PROTECTED_GROUPS = [
  'Capital Account',
  'Reserves & Surplus',
  'Duties & Taxes',
  'Cash-in-Hand',
  'Bank Accounts'
];

/**
 * The ledger names the current chart for this company creates. They are the
 * working chart, so the unused-ledger tool must never offer them.
 */
function leanTemplateNames(db: SqliteDatabase, templatesDir?: string): Set<string> {
  const names = new Set<string>();
  try {
    const profile = db.prepare('SELECT entity_type FROM entity_profile LIMIT 1').get() as
      | { entity_type: string }
      | undefined;
    if (!profile) return names;

    const dir = templatesDir || getAssetPath('templates');
    const registry = JSON.parse(
      fs.readFileSync(path.join(dir, 'entity_registry.json'), 'utf8')
    );
    const entry = registry[profile.entity_type];
    const templatePath = entry?.coaTemplate || entry?.entityTemplate;
    if (!templatePath) return names;

    const template = JSON.parse(fs.readFileSync(path.join(dir, templatePath), 'utf8'));
    for (const ledger of template.ledgers || []) {
      if (ledger?.name) names.add(String(ledger.name).trim().toLowerCase());
    }
  } catch {
    // A missing template must not open the door to deleting the chart; the
    // protected groups still apply, and the caller shows an empty list.
  }
  return names;
}

/** Reads a bracketed ledger name into its plain part and its short code. */
export function splitBracketedName(name: string): { plain: string; detail: string } | null {
  const match = String(name || '').trim().match(/^(.*?)\s*[([{]([^)\]}]*)[)\]}]\s*$/);
  if (!match) return null;
  const plain = match[1].trim();
  const detail = match[2].trim();
  if (!plain) return null;
  return { plain, detail };
}

export function planLedgerRenames(db: SqliteDatabase): RenamePlan {
  const rows = db
    .prepare(
      "SELECT id, name, alias FROM ledgers WHERE is_active = 1 AND (name LIKE '%(%' OR name LIKE '%[%') ORDER BY name"
    )
    .all() as LedgerNameRow[];
  const allNames = db.prepare('SELECT id, name FROM ledgers').all() as Array<{
    id: string;
    name: string;
  }>;
  const takenBy = new Map(allNames.map((row) => [row.name.trim().toLowerCase(), row.id]));

  const renames: LedgerRename[] = [];
  const skipped: LedgerSkip[] = [];

  for (const row of rows) {
    const parts = splitBracketedName(row.name);
    if (!parts) {
      skipped.push({ name: row.name, reason: 'The brackets could not be read safely.' });
      continue;
    }
    const clash = takenBy.get(parts.plain.toLowerCase());
    if (clash && clash !== row.id) {
      skipped.push({
        name: row.name,
        reason: `A ledger named "${parts.plain}" already exists. Merge the two by hand.`
      });
      continue;
    }
    renames.push({
      id: row.id,
      from: row.name,
      to: parts.plain,
      alias: (row.alias || '').trim() || parts.detail
    });
  }

  return { renames, skipped };
}

/** Applies the renames it can still prove are safe. `ids` limits the scope. */
export function applyLedgerRenames(
  db: SqliteDatabase,
  ids?: string[]
): { renamed: number; skipped: LedgerSkip[] } {
  const wanted = ids && ids.length > 0 ? new Set(ids) : null;
  const plan = planLedgerRenames(db);
  const chosen = plan.renames.filter((rename) => !wanted || wanted.has(rename.id));
  let renamed = 0;

  const run = db.transaction(() => {
    for (const rename of chosen) {
      const before = getLedgerByIdQuery(db, rename.id);
      if (!before) continue;

      withAudit({
        db,
        entityType: 'ledger',
        entityId: rename.id,
        action: 'ALTER',
        loadBefore: () => before,
        operation: () => {
          db.prepare(
            'UPDATE ledgers SET name = ?, alias = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
          ).run(rename.to, rename.alias || null, rename.id);
          return true;
        },
        loadAfter: () => getLedgerByIdQuery(db, rename.id),
        context: { reason: `Ledger name cleaned: ${rename.from} -> ${rename.to}` }
      });
      renamed += 1;
    }
  });
  run();

  return { renamed, skipped: plan.skipped };
}

/**
 * Ledgers with no opening balance, no voucher line, no bill and no partner,
 * outside the working chart and the protected groups.
 */
export function planUnusedLedgers(db: SqliteDatabase, templatesDir?: string): UnusedLedger[] {
  const protectedNames = leanTemplateNames(db, templatesDir);
  const placeholders = PROTECTED_GROUPS.map(() => '?').join(', ');

  const rows = db
    .prepare(`
      SELECT l.id, l.name, g.name AS group_name
      FROM ledgers l
      JOIN account_groups g ON g.id = l.group_id
      WHERE l.is_active = 1
        AND l.is_reserved = 0
        AND l.opening_balance_paise = 0
        AND l.partner_id IS NULL
        AND l.is_tax_ledger = 0
        AND g.name NOT IN (${placeholders})
        AND NOT EXISTS (SELECT 1 FROM voucher_entries e WHERE e.ledger_id = l.id)
        AND NOT EXISTS (SELECT 1 FROM bill_references b WHERE b.ledger_id = l.id)
      ORDER BY g.name, l.name
    `)
    .all(...PROTECTED_GROUPS) as Array<{ id: string; name: string; group_name: string }>;

  return rows
    .filter((row) => !protectedNames.has(row.name.trim().toLowerCase()))
    // Home groups of the owner and of the tax setup stay, whatever their name.
    .filter((row) => !PROTECTED_GROUP_PATTERN.test(row.group_name))
    .map((row) => ({ id: row.id, name: row.name, groupName: row.group_name }));
}

/**
 * Removes only ledgers that are still unused at the moment of removal. A ledger
 * that gained a voucher line since the preview is refused and reported.
 */
export function removeUnusedLedgers(
  db: SqliteDatabase,
  ids: string[],
  templatesDir?: string
): { removed: number; skipped: LedgerSkip[] } {
  const candidates = new Map(
    planUnusedLedgers(db, templatesDir).map((ledger) => [ledger.id, ledger])
  );
  const skipped: LedgerSkip[] = [];
  let removed = 0;

  const run = db.transaction(() => {
    for (const id of ids) {
      const candidate = candidates.get(id);
      if (!candidate) {
        skipped.push({
          name: id,
          reason: 'This ledger is no longer unused, so it was kept.'
        });
        continue;
      }
      try {
        deleteLedgerQuery(db, id);
        removed += 1;
      } catch (err: any) {
        skipped.push({ name: candidate.name, reason: err?.message || String(err) });
      }
    }
  });
  run();

  return { removed, skipped };
}
