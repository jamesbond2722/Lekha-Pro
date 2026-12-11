import type { SqliteDatabase } from '../db/types';

function hasCompanyPrefsColumn(db: SqliteDatabase): boolean {
  try {
    const cols = db.prepare('PRAGMA table_info(settings)').all() as Array<{ name: string }>;
    return cols.some((c) => c.name === 'company_prefs_json');
  } catch {
    return false;
  }
}

function parsePrefsJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function getCompanyPrefs(db: SqliteDatabase): Record<string, unknown> {
  if (!hasCompanyPrefsColumn(db)) return {};
  const row = db.prepare('SELECT company_prefs_json FROM settings LIMIT 1').get() as
    | { company_prefs_json?: string | null }
    | undefined;
  return parsePrefsJson(row?.company_prefs_json);
}

export function mergeCompanyPrefs(
  db: SqliteDatabase,
  patch: Record<string, unknown>
): Record<string, unknown> {
  if (!hasCompanyPrefsColumn(db)) return {};
  const runTx = db.transaction((): Record<string, unknown> => {
    const current = getCompanyPrefs(db);
    const next: Record<string, unknown> = { ...current };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) delete next[k];
      else next[k] = v;
    }
    db.prepare('UPDATE settings SET company_prefs_json = ?, updated_at = CURRENT_TIMESTAMP').run(
      JSON.stringify(next)
    );
    return next;
  });
  return runTx();
}
