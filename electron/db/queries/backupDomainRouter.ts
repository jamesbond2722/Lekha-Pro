/**
 * LekhaPro: Backup Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import { createCompanyBackup } from '../../engine/backup/backupEngine';
import { restoreCompanyBackup } from '../../engine/backup/restoreEngine';
import { ensureFreshBackup } from '../../engine/backup/ensureFreshBackup';
import {
  getAutoBackupStatus,
  listBackupsInDirectory,
  pruneOldBackups
} from '../../engine/backup/autoBackupEngine';

export function executeBackupDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    case 'backup:create':
      return createCompanyBackup(db, params);
    case 'backup:ensureFresh':
      return ensureFreshBackup(db, params);
    case 'backup:restore':
      return restoreCompanyBackup(params?.backupFilePath, params?.targetCompanyFilePath);
    case 'backup:getStatus':
      return getAutoBackupStatus(params?.destinationDir);
    case 'backup:list':
      return listBackupsInDirectory(params?.destinationDir);
    case 'backup:prune':
      return pruneOldBackups(params?.destinationDir, params?.maxRetain);
    default:
      return undefined;
  }
}
