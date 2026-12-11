import { randomUUID } from 'crypto';
import type { SqliteDatabase } from '../db/types';

export type PrintDefaultProfile = 'taxInvoice' | 'thermal' | 'report' | string;
export type PrintDefaultsMap = Record<string, Record<string, unknown>>;

function hasPrintDefaultsColumn(db: SqliteDatabase): boolean {
  const cols = db.prepare('PRAGMA table_info(settings)').all() as Array<{ name: string }>;
  return cols.some((c) => c.name === 'print_defaults_json');
}

function parseDefaultsMap(raw: string | null | undefined): PrintDefaultsMap {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as PrintDefaultsMap)
      : {};
  } catch {
    return {};
  }
}

export function getPrintDefaults(
  db: SqliteDatabase,
  profile?: PrintDefaultProfile,
): Record<string, unknown> {
  if (!hasPrintDefaultsColumn(db)) return {};
  const row = db
    .prepare("SELECT print_defaults_json FROM settings WHERE id = 'current'")
    .get() as { print_defaults_json?: string | null } | undefined;
  const map = parseDefaultsMap(row?.print_defaults_json);
  if (!profile) return map;
  const entry = map[profile];
  return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
}

/**
 * Phase 3A Audit Noise Fix (RC-14):
 * Deduplicates settings audit log writes—skips writing a duplicate audit_log
 * row when the saved profile configuration is identical to the existing value.
 */
export function savePrintDefaults(
  db: SqliteDatabase,
  profile: PrintDefaultProfile,
  config: Record<string, unknown> | null,
  performedBy = 'Accountant',
): { success: boolean; defaults: PrintDefaultsMap; auditWritten: boolean } {
  const cleanProfile = (profile || '').trim();
  if (!cleanProfile) {
    throw new Error('Print profile name is required.');
  }

  let auditWritten = false;

  const runTx = db.transaction((): PrintDefaultsMap => {
    if (!hasPrintDefaultsColumn(db)) {
      db.exec('ALTER TABLE settings ADD COLUMN print_defaults_json TEXT');
    }

    const row = db
      .prepare("SELECT print_defaults_json FROM settings WHERE id = 'current'")
      .get() as { print_defaults_json?: string | null } | undefined;
    const current = parseDefaultsMap(row?.print_defaults_json);
    const prevSerialized = JSON.stringify(current[cleanProfile] ?? null);
    const nextSerialized = JSON.stringify(config ?? null);

    const next: PrintDefaultsMap = { ...current };
    if (config === null) {
      delete next[cleanProfile];
    } else {
      next[cleanProfile] = { ...config };
    }

    if (prevSerialized === nextSerialized) {
      return next;
    }

    db.prepare(
      "UPDATE settings SET print_defaults_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 'current'",
    ).run(JSON.stringify(next));

    db.prepare(
      `INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by)
       VALUES (?, 'company_settings', ?, 'update', ?, ?)`,
    ).run(
      randomUUID(),
      `print_defaults:${cleanProfile}`,
      JSON.stringify({
        profile: cleanProfile,
        operation: config === null ? 'reset' : 'update',
        config,
      }),
      performedBy || 'Accountant',
    );
    auditWritten = true;

    return next;
  });

  const defaults = runTx();
  return { success: true, defaults, auditWritten };
}
