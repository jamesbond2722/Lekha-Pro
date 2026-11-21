/**
 * LekhaPro: Auto-Backup & Rotation Engine
 * Manages periodic auto-backups, retention rotation (keeps last 30), and 7-day warning alerts.
 * Rule: Strictly < 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../../db/types';
import { createCompanyBackup } from './backupEngine';
import type { AutoBackupConfig, AutoBackupStatus, BackupResult } from './types';

export function listBackupsInDirectory(
  destinationDir: string
): { fileName: string; filePath: string; fileSizeBytes: number; createdAt: string; mtimeMs: number }[] {
  if (!fs.existsSync(destinationDir)) {
    return [];
  }

  const files = fs.readdirSync(destinationDir)
    .filter((f) => f.endsWith('.lekhabak'))
    .map((fileName) => {
      const filePath = path.join(destinationDir, fileName);
      try {
        const stat = fs.statSync(filePath);
        return {
          fileName,
          filePath,
          fileSizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          mtimeMs: stat.mtimeMs
        };
      } catch {
        return null;
      }
    })
    .filter((f): f is NonNullable<typeof f> => f !== null)
    .sort((a, b) => b.mtimeMs - a.mtimeMs); // newest first

  return files;
}

export function pruneOldBackups(
  destinationDir: string,
  maxBackupsToRetain: number = 30
): number {
  const backups = listBackupsInDirectory(destinationDir);
  if (backups.length <= maxBackupsToRetain) {
    return 0;
  }

  const toDelete = backups.slice(maxBackupsToRetain);
  let deletedCount = 0;

  for (const item of toDelete) {
    try {
      fs.unlinkSync(item.filePath);
      deletedCount++;
    } catch (err) {
      console.warn(`Could not prune old backup ${item.filePath}:`, err);
    }
  }

  return deletedCount;
}

export function getAutoBackupStatus(destinationDir: string): AutoBackupStatus {
  const backups = listBackupsInDirectory(destinationDir);
  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  if (backups.length === 0) {
    return {
      lastBackupAt: null,
      totalBackups: 0,
      warningNoBackupSevenDays: true,
      recentBackups: []
    };
  }

  const newest = backups[0];
  const ageMs = nowMs - newest.mtimeMs;
  const warningNoBackupSevenDays = ageMs > sevenDaysMs;

  return {
    lastBackupAt: newest.createdAt,
    totalBackups: backups.length,
    warningNoBackupSevenDays,
    recentBackups: backups.slice(0, 10).map(({ fileName, filePath, fileSizeBytes, createdAt }) => ({
      fileName,
      filePath,
      fileSizeBytes,
      createdAt
    }))
  };
}

export async function runAutoBackupCycle(
  db: SqliteDatabase,
  companyFilePath: string,
  config: AutoBackupConfig
): Promise<BackupResult | null> {
  if (!config.enabled) {
    return null;
  }

  const result = await createCompanyBackup(db, {
    companyFilePath,
    destinationDir: config.destinationDir
  });

  pruneOldBackups(config.destinationDir, config.maxBackupsToRetain);

  return result;
}
