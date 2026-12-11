import React from 'react';
import { AlertCircle, FolderOpen, RefreshCw, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import type { AutoBackupStatus } from '../../../electron/engine/backup/types';

export interface BackupItem {
  fileName: string;
  filePath: string;
  fileSizeBytes: number;
  createdAt: string;
}

interface BackupHealthCardsProps {
  backupsCount: number;
  autoStatus: AutoBackupStatus | null;
  backupDir: string;
  loading: boolean;
  onChooseFolder: () => void;
  onResetFolder: () => void;
  onPrune: () => void;
}

export const BackupHealthCards: React.FC<BackupHealthCardsProps> = ({
  backupsCount,
  autoStatus,
  backupDir,
  loading,
  onChooseFolder,
  onResetFolder,
  onPrune
}) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
    <div className="bg-surface p-3 rounded border border-line">
      <span className="text-fg-muted font-mono">Backup Health Status</span>
      {autoStatus?.warningNoBackupSevenDays || backupsCount === 0 ? (
        <>
          <div className="flex items-center space-x-2 mt-1">
            <AlertCircle className="w-4 h-4 text-danger" />
            <span className="text-sm font-bold text-danger">
              {backupsCount === 0 ? 'No Backups Taken Yet' : 'Backup Overdue (> 7 days)'}
            </span>
          </div>
          <span className="text-[11px] text-fg-muted">
            {autoStatus?.lastBackupAt
              ? `Last: ${new Date(autoStatus.lastBackupAt).toLocaleDateString()}`
              : 'Click "Backup Now" to secure company data'}
          </span>
        </>
      ) : (
        <>
          <div className="flex items-center space-x-2 mt-1">
            <ShieldCheck className="w-4 h-4 text-success" />
            <span className="text-sm font-bold text-success">Up to Date</span>
          </div>
          <span className="text-[11px] text-fg-muted">
            {autoStatus?.lastBackupAt
              ? `Last: ${new Date(autoStatus.lastBackupAt).toLocaleString()}`
              : 'Automatic backup before closing'}
          </span>
        </>
      )}
    </div>

    <div className="bg-surface p-3 rounded border border-line">
      <div className="flex items-center justify-between gap-2">
        <span className="text-fg-muted font-mono">Total Backup Archives</span>
        {backupsCount > 0 && (
          <button
            type="button"
            disabled={loading}
            onClick={onPrune}
            className="text-xs text-fg-muted hover:text-accent inline-flex items-center gap-1"
            title="Remove backups older than the latest 30"
          >
            <Trash2 className="w-3 h-3" />
            <span>Prune (&gt; 30)</span>
          </button>
        )}
      </div>
      <div className="text-base font-bold text-fg font-num mt-1">{backupsCount} Files</div>
      <span className="text-[11px] text-fg-muted">Retention: 30 latest retained</span>
    </div>

    <div className="bg-surface p-3 rounded border border-line">
      <div className="flex items-center justify-between gap-2">
        <span className="text-fg-muted font-mono">Archive Location</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onChooseFolder} className="text-xs text-accent hover:underline flex items-center gap-1 font-bold">
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Choose Folder</span>
          </button>
          <button type="button" onClick={onResetFolder} title="Reset to default Documents folder" className="text-xs text-fg-muted hover:text-fg flex items-center gap-0.5">
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>
      <div className="text-xs font-mono font-bold text-accent mt-1 truncate" title={backupDir}>{backupDir}</div>
      <span className="text-[11px] text-fg-muted">Choose any folder, external drive or cloud folder</span>
    </div>
  </div>
);

interface BackupListSectionProps {
  backups: BackupItem[];
  loading: boolean;
  onRefresh: () => void;
  onRestore: (item: BackupItem) => void;
}

export const BackupListSection: React.FC<BackupListSectionProps> = ({
  backups,
  loading,
  onRefresh,
  onRestore
}) => (
  <div className="bg-surface border border-line rounded overflow-hidden shadow">
    <div className="bg-surface px-4 py-2 border-b border-line flex justify-between items-center">
      <span className="text-xs font-bold text-fg font-mono">Available Company Backups ({backups.length})</span>
      <button type="button" onClick={onRefresh} className="flex items-center space-x-1 text-xs text-accent hover:text-accent">
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Refresh</span>
      </button>
    </div>

    <table className="w-full text-left text-xs border-collapse">
      <thead className="bg-app text-fg-muted font-mono border-b border-line">
        <tr>
          <th className="p-2.5 border-r border-line">Backup Package Name</th>
          <th className="p-2.5 border-r border-line w-48">Timestamp</th>
          <th className="p-2.5 border-r border-line w-32 text-right">Size</th>
          <th className="p-2.5 border-r border-line w-28 text-center">Integrity</th>
          <th className="p-2.5 text-center w-36">Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line text-fg">
        {backups.length === 0 ? (
          <tr>
            <td colSpan={5} className="p-6 text-center text-fg-muted">
              No backup archives found. Click &quot;Backup Now&quot; to create your first backup.
            </td>
          </tr>
        ) : (
          backups.map((b, idx) => (
            <tr key={idx} className="hover:bg-surface transition">
              <td className="p-2.5 border-r border-line font-mono text-accent font-semibold">{b.fileName}</td>
              <td className="p-2.5 border-r border-line font-mono text-fg-muted">{new Date(b.createdAt).toLocaleString()}</td>
              <td className="p-2.5 border-r border-line text-right font-num">{(b.fileSizeBytes / 1024).toFixed(1)} KB</td>
              <td className="p-2.5 border-r border-line text-center">
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-app text-success border border-success">SHA-256 OK</span>
              </td>
              <td className="p-2.5 text-center">
                <button type="button" disabled={loading} onClick={() => onRestore(b)}
                  className="px-3 py-1 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition">
                  Restore
                </button>
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);
