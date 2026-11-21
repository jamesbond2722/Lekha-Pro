/**
 * LekhaPro: Backup, Restore & Release Types
 * Rule: Strictly < 300 lines.
 */

export interface BackupManifest {
  appName: string;
  appVersion: string;
  companyName: string;
  originalFileName: string;
  schemaVersion: number;
  createdAt: string;
  dbChecksumSha256: string;
  dbByteLength: number;
}

export interface BackupResult {
  success: boolean;
  backupFilePath: string;
  fileName: string;
  fileSizeBytes: number;
  manifest: BackupManifest;
}

export interface RestoreResult {
  success: boolean;
  restoredToFilePath: string;
  safetyCopyPath: string | null;
  manifest: BackupManifest;
  integrityOk: boolean;
}

export interface AutoBackupConfig {
  enabled: boolean;
  destinationDir: string;
  intervalMinutes: number; // default 30
  maxBackupsToRetain: number; // default 30
}

export interface AutoBackupStatus {
  lastBackupAt: string | null;
  totalBackups: number;
  warningNoBackupSevenDays: boolean;
  recentBackups: {
    fileName: string;
    filePath: string;
    fileSizeBytes: number;
    createdAt: string;
  }[];
}
