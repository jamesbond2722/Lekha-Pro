/**
 * LekhaPro: Safe Restore Engine
 * Verifies SHA-256 checksum, verifies PRAGMA integrity_check,
 * and ALWAYS keeps a timestamped safety copy before replacing target.
 * Rule: Strictly < 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import Database from 'better-sqlite3';
import { unpackZip } from './zipHelper';
import type { BackupManifest, RestoreResult } from './types';

export async function restoreCompanyBackup(
  backupFilePath: string,
  targetCompanyFilePath: string
): Promise<RestoreResult> {
  if (!fs.existsSync(backupFilePath)) {
    throw new Error(`Backup file not found at: ${backupFilePath}`);
  }

  // 1. Read archive and unpack
  const archiveBytes = fs.readFileSync(backupFilePath);
  let files: { name: string; data: Buffer }[];
  try {
    files = unpackZip(archiveBytes);
  } catch (err: any) {
    throw new Error(`Corrupted archive or invalid .lekhabak file: ${err.message}`);
  }

  const manifestEntry = files.find((f) => f.name === 'manifest.json');
  const dbEntry = files.find((f) => f.name === 'company.db');

  if (!manifestEntry || !dbEntry) {
    throw new Error('Invalid backup archive: manifest.json or company.db missing from .lekhabak');
  }

  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(manifestEntry.data.toString('utf-8'));
  } catch (parseErr: any) {
    throw new Error(`Invalid manifest in backup file: ${parseErr.message}`);
  }

  // 2. Verify SHA-256 checksum
  const dbBytes = dbEntry.data;
  const actualHash = crypto.createHash('sha256').update(dbBytes).digest('hex');
  if (actualHash.toLowerCase() !== manifest.dbChecksumSha256.toLowerCase()) {
    throw new Error(
      `Checksum verification failed! Expected ${manifest.dbChecksumSha256}, but got ${actualHash}. The backup file is corrupted or has been tampered with.`
    );
  }

  // 3. Verify SQLite PRAGMA integrity_check on temporary file
  const tempVerifyDir = path.dirname(targetCompanyFilePath);
  if (!fs.existsSync(tempVerifyDir)) {
    fs.mkdirSync(tempVerifyDir, { recursive: true });
  }
  const tempVerifyPath = path.join(tempVerifyDir, `_restore_verify_${crypto.randomUUID()}.db`);

  try {
    fs.writeFileSync(tempVerifyPath, dbBytes);

    const testDb = new Database(tempVerifyPath);
    const integrityRow = testDb.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    testDb.close();

    if (integrityRow?.integrity_check !== 'ok') {
      throw new Error(`SQLite database integrity check failed: ${integrityRow?.integrity_check}`);
    }

    // 4. Safety copy: NEVER overwrite without a copy
    let safetyCopyPath: string | null = null;
    if (fs.existsSync(targetCompanyFilePath)) {
      const now = new Date().toISOString().replace(/[:.]/g, '-');
      safetyCopyPath = `${targetCompanyFilePath}.pre_restore_${now}`;
      fs.copyFileSync(targetCompanyFilePath, safetyCopyPath);
    }

    // 5. Replace target company file and remove any stale SQLite WAL/SHM sidecars
    fs.copyFileSync(tempVerifyPath, targetCompanyFilePath);
    for (const suffix of ['-wal', '-shm']) {
      const sidecar = `${targetCompanyFilePath}${suffix}`;
      if (fs.existsSync(sidecar)) {
        try {
          fs.unlinkSync(sidecar);
        } catch {
          // ignore locked sidecar
        }
      }
    }

    return {
      success: true,
      restoredToFilePath: targetCompanyFilePath,
      safetyCopyPath,
      manifest,
      integrityOk: true
    };
  } finally {
    if (fs.existsSync(tempVerifyPath)) {
      try {
        fs.unlinkSync(tempVerifyPath);
      } catch {
        // ignore
      }
    }
  }
}
