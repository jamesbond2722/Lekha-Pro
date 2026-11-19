import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from './types';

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
  const dir = migrationsDir || path.resolve(__dirname, '../migrations');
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

  for (const file of files) {
    const match = file.match(/^(\d{3})_/);
    if (!match) continue;

    const migrationNumber = parseInt(match[1], 10);

    if (migrationNumber > currentVersion) {
      // Auto-backup file before running any migration (if the file is on disk and has existing data)
      if (fs.existsSync(dbFilePath) && currentVersion > 0) {
        const backupPath = `${dbFilePath}.bak_v${currentVersion}`;
        try {
          fs.copyFileSync(dbFilePath, backupPath);
        } catch (backupErr) {
          console.warn(`Could not create auto-backup at ${backupPath}:`, backupErr);
        }
      }

      const filePath = path.join(dir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      // Execute migration inside a transaction
      const runTransaction = db.transaction(() => {
        db.exec(sql);
        db.exec(`PRAGMA user_version = ${migrationNumber};`);
      });

      runTransaction();

      currentVersion = migrationNumber;
      appliedFiles.push(file);
    }
  }

  return {
    appliedCount: appliedFiles.length,
    initialVersion,
    finalVersion: currentVersion,
    appliedFiles
  };
}
