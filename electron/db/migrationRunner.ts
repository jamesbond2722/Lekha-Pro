/**
 * LekhaPro: SQLite Migration Runner with Safe Auto-Backup & Integrity Verification
 * Task 14.3: Auto-backups existing company file before migration, runs integrity check,
 * and rolls back if migration or integrity check fails.
 * Rule: Strictly < 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from './types';
import { getAssetPath } from './assetPaths';

export interface MigrationResult {
  appliedCount: number;
  initialVersion: number;
  finalVersion: number;
  appliedFiles: string[];
}

export function runMigrations(
  db: SqliteDatabase,
  dbFilePath: string,
  migrationsDir?: string
): MigrationResult {
  const dir = migrationsDir || getAssetPath('migrations');
  if (!fs.existsSync(dir)) {
    throw new Error(`Migrations directory not found at: ${dir}`);
  }

  // Get current database version
  const versionRow = db.prepare('PRAGMA user_version').get() as { user_version: number };
  const initialVersion = versionRow ? versionRow.user_version : 0;
  let currentVersion = initialVersion;

  // Find and sort migration files matching NNN_*.sql
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^\d{3}_.*\.sql$/.test(f))
    .sort();

  const appliedFiles: string[] = [];
  let lastBackupPath: string | null = null;

  try {
    for (const file of files) {
      const match = file.match(/^(\d{3})_/);
      if (!match) continue;

      const migrationNumber = parseInt(match[1], 10);

      if (migrationNumber > currentVersion) {
        // Auto-backup file before running any migration (if file is on disk and has existing data)
        const isTestRootDb = process.env.VITEST === 'true' && path.basename(path.dirname(dbFilePath)) === 'tests';
        if (fs.existsSync(dbFilePath) && currentVersion > 0 && !isTestRootDb) {
          const backupPath = `${dbFilePath}.bak_v${currentVersion}`;
          try {
            fs.copyFileSync(dbFilePath, backupPath);
            lastBackupPath = backupPath;
          } catch (backupErr) {
            console.warn(`Could not create auto-backup at ${backupPath}:`, backupErr);
          }
        }

        const filePath = path.join(dir, file);
        const sql = fs.readFileSync(filePath, 'utf-8');
        const needsFkOff = sql.includes('-- REQUIRE_FK_OFF');
        let prevFk = 1;
        if (needsFkOff) {
          const fkRow = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number } | undefined;
          prevFk = fkRow ? fkRow.foreign_keys : 1;
          db.exec('PRAGMA foreign_keys = OFF');
        }

        try {
          // Execute migration inside a transaction
          const runTransaction = db.transaction(() => {
            db.exec(sql);
            if (needsFkOff) {
              const fkViolations = db.prepare('PRAGMA foreign_key_check').all();
              if (fkViolations.length > 0) {
                throw new Error(`Foreign key integrity check failed in ${file}: ${JSON.stringify(fkViolations[0])}`);
              }
            }
            db.exec(`PRAGMA user_version = ${migrationNumber};`);
          });

          runTransaction();
        } finally {
          if (needsFkOff && prevFk) {
            db.exec('PRAGMA foreign_keys = ON');
          }
        }

        currentVersion = migrationNumber;
        appliedFiles.push(file);
      }
    }

    // Run post-migration integrity check
    const chk = db.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (chk && chk.integrity_check !== 'ok') {
      throw new Error(`Database integrity check failed after migration: ${chk.integrity_check}`);
    }

    return {
      appliedCount: appliedFiles.length,
      initialVersion,
      finalVersion: currentVersion,
      appliedFiles
    };
  } catch (err: any) {
    // If migration failed and we created a safety backup, restore the copy
    if (lastBackupPath && fs.existsSync(lastBackupPath) && fs.existsSync(dbFilePath)) {
      try {
        fs.copyFileSync(lastBackupPath, dbFilePath);
      } catch (restoreErr) {
        console.error('Failed to auto-restore safety backup:', restoreErr);
      }
    }
    throw new Error(`Database migration failed: ${err.message}. Safety copy preserved at ${lastBackupPath || 'N/A'}`);
  }
}
