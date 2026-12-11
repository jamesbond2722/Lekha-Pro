/**
 * LekhaPro: Fresh Backup Safety Gate (Phase P0)
 * Ensures a recent verified .lekhabak backup exists before bulk edits,
 * proposed-entry posting, or year-end operations.
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import { createCompanyBackup } from './backupEngine';
import { listBackupsInDirectory, pruneOldBackups } from './autoBackupEngine';

export interface EnsureFreshBackupOptions {
  companyFilePath: string;
  destinationDir: string;
  reason: string;
  companyName?: string;
  /** If true, always creates a new backup even if a recent one exists (recommended before bulk edits). */
  force?: boolean;
  /** Maximum age in hours before a backup is considered stale. Default: 24. */
  maxAgeHours?: number;
  /** Retention count for automatic pruning after creating a new backup. Default: 30. */
  maxBackupsToRetain?: number;
  /** Optional clock override for deterministic unit tests. */
  nowMs?: number;
}

export interface EnsureFreshBackupResult {
  created: boolean;
  backupId: string;
  backupFilePath: string;
  createdAt: string;
  reason: string;
  checksumSha256?: string;
}

const DEFAULT_MAX_AGE_HOURS = 24;
const DEFAULT_MAX_RETAIN = 30;

export async function ensureFreshBackup(
  db: SqliteDatabase,
  options: EnsureFreshBackupOptions
): Promise<EnsureFreshBackupResult> {
  const reason = (options.reason || 'safety-gate').trim();
  const maxAgeHours = options.maxAgeHours ?? DEFAULT_MAX_AGE_HOURS;
  const maxRetain = options.maxBackupsToRetain ?? DEFAULT_MAX_RETAIN;
  const nowMs = options.nowMs ?? Date.now();
  const maxAgeMs = Math.max(0, maxAgeHours) * 60 * 60 * 1000;

  if (!options.force) {
    const existing = listBackupsInDirectory(options.destinationDir);
    if (existing.length > 0) {
      const newest = existing[0];
      const ageMs = Math.max(0, nowMs - newest.mtimeMs);
      if (ageMs <= maxAgeMs) {
        return {
          created: false,
          backupId: newest.fileName,
          backupFilePath: newest.filePath,
          createdAt: newest.createdAt,
          reason
        };
      }
    }
  }

  const created = await createCompanyBackup(db, {
    companyFilePath: options.companyFilePath,
    destinationDir: options.destinationDir,
    companyName: options.companyName
  });

  if (maxRetain > 0) {
    pruneOldBackups(options.destinationDir, maxRetain);
  }

  return {
    created: true,
    backupId: created.fileName,
    backupFilePath: created.backupFilePath,
    createdAt: created.manifest.createdAt,
    reason,
    checksumSha256: created.manifest.dbChecksumSha256
  };
}
