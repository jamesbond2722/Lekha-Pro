import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { backupService } from '../../services/backupService';
import type { AutoBackupStatus } from '../../../electron/engine/backup/types';
import { Database, ShieldCheck, Download, AlertCircle, Upload, FileSpreadsheet } from 'lucide-react';
import { exportCaAuditPackWorkbook } from '../../utils/caAuditPackExport';
import { BackupHealthCards, BackupListSection, type BackupItem } from './BackupListSection';
import { CloudMirrorCard } from './CloudMirrorCard';
import { useTranslation } from '../../i18n/LanguageContext';
import { appConfirm } from '../../utils/appDialog';

export const BackupRestoreView: React.FC = () => {
  const { tr } = useTranslation();
  const { activeCompany, refreshData, vouchers, ledgers, stockItems, groups } = useApp();
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const ae = document.activeElement as HTMLElement | null;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      rootRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [autoStatus, setAutoStatus] = useState<AutoBackupStatus | null>(null);
  const [backupDir, setBackupDir] = useState<string>('Documents/LekhaPro/backups');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const fetchBackups = useCallback(async (dirOverride?: string) => {
    const dir = dirOverride ?? backupDir;
    try {
      const [list, status] = await Promise.all([
        backupService.listBackups(dir),
        backupService.getAutoBackupStatus(dir).catch(() => null)
      ]);
      setBackups(list || []);
      setAutoStatus(status);
    } catch (err: any) {
      setBackups([]);
      setAutoStatus(null);
      setStatusMessage({ text: err?.message || 'Could not load backup archives from disk.', isError: true });
    }
  }, [backupDir]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let resolvedDir = 'Documents/LekhaPro/backups';
      try {
        resolvedDir = await backupService.getDefaultDir();
      } catch { /* pure unit test fallback */ }
      if (!cancelled) {
        setBackupDir(resolvedDir);
        await fetchBackups(resolvedDir);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleChooseFolder = async () => {
    try {
      const chosen = await backupService.chooseFolder();
      if (!chosen) return;
      setBackupDir(chosen);
      setStatusMessage({ text: `Backup location updated to: ${chosen}`, isError: false });
      await fetchBackups(chosen);
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Could not change backup folder.', isError: true });
    }
  };

  const handleResetFolder = async () => {
    try {
      const dir = await backupService.resetFolder();
      setBackupDir(dir);
      setStatusMessage({ text: `Backup location reset to default: ${dir}`, isError: false });
      await fetchBackups(dir);
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Could not reset backup folder.', isError: true });
    }
  };

  const handleCreateBackup = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await backupService.createBackup({
        companyFilePath: 'active',
        destinationDir: backupDir,
        companyName: activeCompany?.name
      });
      setStatusMessage({
        text: `Backup created: ${res.fileName} (SHA-256: ${res.manifest.dbChecksumSha256.substring(0, 16)}...)`,
        isError: false
      });
      await fetchBackups(backupDir);
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Backup failed. Check disk space and permissions.', isError: true });
    } finally {
      setLoading(false);
    }
  };

  const handleBrowseRestore = async () => {
    try {
      const pickedFile = await backupService.chooseRestoreFile();
      if (!pickedFile) return;
      const name = pickedFile.split(/[/\\]/).pop() || pickedFile;
      await handleRestore({ fileName: name, filePath: pickedFile, fileSizeBytes: 0, createdAt: new Date().toISOString() });
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Could not open backup file.', isError: true });
    }
  };

  const handleRestore = async (backup: BackupItem) => {
    if (
      !(await appConfirm(
        `Are you sure you want to restore "${backup.fileName}"? A timestamped safety copy will be preserved before replacement.`,
        'Restore Backup'
      ))
    ) {
      return;
    }
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await backupService.restoreBackup({ backupFilePath: backup.filePath, targetCompanyFilePath: 'active' });
      setStatusMessage({
        text: `Restored ${backup.fileName} (SHA-256 verified${res.safetyCopyPath ? `, safety copy saved` : ''}). Reloading books...`,
        isError: false
      });
      await refreshData();
    } catch (err: any) {
      setStatusMessage({ text: err?.message || `Restore failed for ${backup.fileName}. Your current books were not replaced.`, isError: true });
    } finally {
      setLoading(false);
    }
  };

  const handlePruneBackups = async () => {
    setLoading(true);
    try {
      const removed = await backupService.pruneBackups(backupDir, 30);
      setStatusMessage({
        text: removed > 0 ? `Removed ${removed} older backup archive(s); keeping latest 30.` : '30 or fewer backups exist; nothing pruned.',
        isError: false
      });
      await fetchBackups(backupDir);
    } catch (err: any) {
      setStatusMessage({ text: err?.message || 'Could not prune older backups.', isError: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="region"
      aria-label={tr('Backup & Restore')}
      className="h-full min-h-0 overflow-y-auto p-4 md:p-5 space-y-4 bg-app text-fg focus:outline-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-line shadow-sm">
        <div className="flex items-center space-x-3">
          <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
            <Database className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">{tr('Backup & Restore')}</h1>
            <p className="text-xs text-fg-muted">{tr('Create immutable .lekhabak archives with SHA-256 integrity verification')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              void exportCaAuditPackWorkbook({
                company: activeCompany,
                vouchers,
                ledgers,
                stockItems,
                accountGroups: groups || [],
              }).then((r) => {
                if (r?.success) setStatusMessage({ text: `Exported 8-sheet CA Audit Pack: ${r.filePath || 'Saved'}`, isError: false });
              }).catch((err) => {
                setStatusMessage({ text: err?.message || 'Could not export CA Audit Pack.', isError: true });
              });
            }}
            className="flex items-center space-x-2 px-3.5 py-2 bg-surface-subtle hover:bg-app hover:border-accent text-fg font-medium rounded-lg border border-line text-xs transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-accent" />
            <span>{tr('Export CA Audit Pack (.xlsx)')}</span>
          </button>
          <button type="button" disabled={loading} onClick={() => void handleBrowseRestore()}
            className="flex items-center space-x-2 px-3.5 py-2 bg-surface-subtle hover:bg-app hover:border-accent text-fg font-medium rounded-lg border border-line text-xs transition">
            <Upload className="w-4 h-4 text-accent" />
            <span>{tr('Restore from File...')}</span>
          </button>
          <button type="button" disabled={loading} onClick={handleCreateBackup}
            className="flex items-center space-x-2 px-4 py-2 bg-accent hover:opacity-95 text-accent-fg font-semibold rounded-lg text-xs transition shadow-sm">
            <Download className="w-4 h-4" />
            <span>{tr(loading ? 'Creating Backup...' : 'Backup Now')}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role={statusMessage.isError ? 'alert' : 'status'} className={`p-3 rounded-xl border text-xs flex items-center space-x-2 font-medium ${
          statusMessage.isError ? 'bg-[var(--danger-soft)] border-danger/40 text-danger' : 'bg-[var(--success-soft)] border-success/40 text-success'
        }`}>
          {statusMessage.isError ? <AlertCircle className="w-4 h-4 shrink-0 text-danger" /> : <ShieldCheck className="w-4 h-4 shrink-0 text-success" />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <BackupHealthCards
        backupsCount={backups.length}
        autoStatus={autoStatus}
        backupDir={backupDir}
        loading={loading}
        onChooseFolder={() => void handleChooseFolder()}
        onResetFolder={() => void handleResetFolder()}
        onPrune={() => void handlePruneBackups()}
      />

      <CloudMirrorCard
        companyName={activeCompany?.name}
        onStatusMessage={setStatusMessage}
      />

      <BackupListSection
        backups={backups}
        loading={loading}
        onRefresh={() => void fetchBackups(backupDir)}
        onRestore={(b) => void handleRestore(b)}
      />
    </div>
  );
};
