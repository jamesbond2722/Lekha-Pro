import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from './types';

export interface IntegrityCheckResult {
  ok: boolean;
  message: string;
}

/** Runs SQLite PRAGMA integrity_check(1) and returns a clear result. */
export function verifyDatabaseIntegrity(db: SqliteDatabase): IntegrityCheckResult {
  try {
    const row = db.prepare('PRAGMA integrity_check(1)').get() as { integrity_check?: string } | undefined;
    const status = String(row?.integrity_check || '').trim().toLowerCase();
    if (status === 'ok') {
      return { ok: true, message: 'ok' };
    }
    return { ok: false, message: status || 'Database integrity check returned unexpected output.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Creates a timestamped pre-migration backup copy of an existing .lekha file
 * before schema migrations run. Keeps the latest 5 pre-migration backups.
 */
export function createPreMigrationBackup(filePath: string): { created: boolean; backupPath?: string; error?: string } {
  try {
    if (!fs.existsSync(filePath)) return { created: false };
    const stat = fs.statSync(filePath);
    if (stat.size === 0) return { created: false };

    const dir = path.dirname(filePath);
    const base = path.basename(filePath, path.extname(filePath));
    const backupDir = path.join(dir, '.pre-migration-backups');
    fs.mkdirSync(backupDir, { recursive: true });

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `${base}_${stamp}.lekhabak`);
    fs.copyFileSync(filePath, backupPath);

    // Prune older pre-migration backups (keep newest 5)
    const existing = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith(`${base}_`) && f.endsWith('.lekhabak'))
      .sort()
      .reverse();
    for (const stale of existing.slice(5)) {
      try {
        fs.unlinkSync(path.join(backupDir, stale));
      } catch (pruneErr) {
        console.warn('[dbSafety] Could not prune old backup:', stale, pruneErr instanceof Error ? pruneErr.message : String(pruneErr));
      }
    }

    return { created: true, backupPath };
  } catch (err) {
    return {
      created: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
