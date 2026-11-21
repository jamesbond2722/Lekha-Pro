/**
 * LekhaPro: Real Backup Engine
 * Uses SQLite's online backup API, SHA-256 integrity digest, and PKZIP compression (.lekhabak)
 * Rule: Strictly < 300 lines.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../../db/types';
import { packZip } from './zipHelper';
import type { BackupManifest, BackupResult } from './types';

export interface CreateBackupOptions {
  companyFilePath: string;
  destinationDir: string;
  companyName?: string;
}

export async function createCompanyBackup(
  db: SqliteDatabase,
  options: CreateBackupOptions
): Promise<BackupResult> {
  if (!fs.existsSync(options.destinationDir)) {
    fs.mkdirSync(options.destinationDir, { recursive: true });
  }

  // 1. Resolve company name and schema version
  let companyName = options.companyName;
  if (!companyName) {
    try {
      const row = db.prepare('SELECT legal_name FROM company_gst_registrations WHERE is_default = 1 LIMIT 1').get() as { legal_name: string } | undefined;
      companyName = row?.legal_name;
    } catch {
      // fallback
    }
    if (!companyName) {
      companyName = path.basename(options.companyFilePath, path.extname(options.companyFilePath));
    }
  }

  const sanitizedName = companyName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-');
  const backupFileName = `${sanitizedName}_${timestamp}.lekhabak`;
  const finalBackupPath = path.join(options.destinationDir, backupFileName);

  // 2. Perform point-in-time online SQLite backup using db.backup()
  const tempSnapshotPath = path.join(options.destinationDir, `_temp_${crypto.randomUUID()}.db`);

  try {
    // db.backup() executes SQLite's sqlite3_backup_* API safely while the DB is open
    await (db as any).backup(tempSnapshotPath);

    // 3. Verify integrity of the snapshot
    const snapshotDb = new Database(tempSnapshotPath);
    const integrityRow = snapshotDb.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (integrityRow?.integrity_check !== 'ok') {
      snapshotDb.close();
      throw new Error(`Integrity check failed on snapshot: ${integrityRow?.integrity_check}`);
    }

    const versionRow = snapshotDb.prepare('PRAGMA user_version').get() as { user_version: number };
    const schemaVersion = versionRow ? versionRow.user_version : 0;
    snapshotDb.close();

    // 4. Compute SHA-256 checksum and read bytes of snapshot
    const dbBytes = fs.readFileSync(tempSnapshotPath);
    const hash = crypto.createHash('sha256').update(dbBytes).digest('hex');

    // 5. Construct manifest
    const manifest: BackupManifest = {
      appName: 'LekhaPro',
      appVersion: '1.0.0',
      companyName,
      originalFileName: path.basename(options.companyFilePath),
      schemaVersion,
      createdAt: now.toISOString(),
      dbChecksumSha256: hash,
      dbByteLength: dbBytes.length
    };

    // 6. Zip into .lekhabak package
    const zipBuffer = packZip([
      { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) },
      { name: 'company.db', data: dbBytes }
    ]);

    fs.writeFileSync(finalBackupPath, zipBuffer);

    return {
      success: true,
      backupFilePath: finalBackupPath,
      fileName: backupFileName,
      fileSizeBytes: zipBuffer.length,
      manifest
    };
  } finally {
    // 7. Cleanup temp snapshot
    if (fs.existsSync(tempSnapshotPath)) {
      try {
        fs.unlinkSync(tempSnapshotPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}
