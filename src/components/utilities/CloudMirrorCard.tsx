import React, { useEffect, useState } from 'react';
import { Cloud, FolderOpen, FileArchive, ExternalLink, RefreshCw, X } from 'lucide-react';
import { backupService } from '../../services/backupService';
import { useTranslation } from '../../i18n/LanguageContext';

interface CloudMirrorCardProps {
  companyName?: string;
  onStatusMessage: (msg: { text: string; isError?: boolean }) => void;
}

export const CloudMirrorCard: React.FC<CloudMirrorCardProps> = ({ companyName, onStatusMessage }) => {
  const { tr } = useTranslation();
  const [mirrorPath, setMirrorPath] = useState('');
  const [detected, setDetected] = useState<Array<{ provider: string; folderPath: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [lastPackPath, setLastPackPath] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void backupService
      .getCloudMirror()
      .then((res) => {
        if (!active) return;
        setMirrorPath(res.folderPath || '');
        setDetected(res.detectedFolders || []);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleChooseMirror = async (presetPath?: string) => {
    setBusy(true);
    try {
      const chosen = await backupService.chooseCloudMirror(presetPath);
      if (chosen) {
        setMirrorPath(chosen);
        onStatusMessage({ text: `Cloud auto-mirror enabled: ${chosen}`, isError: false });
      }
    } catch (err: any) {
      onStatusMessage({ text: err?.message || 'Could not configure cloud mirror folder.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handleClearMirror = async () => {
    setBusy(true);
    try {
      await backupService.clearCloudMirror();
      setMirrorPath('');
      onStatusMessage({ text: 'Cloud backup mirror cleared.', isError: false });
    } catch (err: any) {
      onStatusMessage({ text: err?.message || 'Could not clear cloud mirror.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handleMirrorNow = async () => {
    setBusy(true);
    try {
      const res = await backupService.mirrorNow();
      onStatusMessage({ text: `Backup mirrored cleanly to ${res.copiedPath || mirrorPath}.`, isError: false });
    } catch (err: any) {
      onStatusMessage({ text: err?.message || 'Cloud mirror backup failed.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  const handleExportAuditorPack = async () => {
    setBusy(true);
    try {
      const res = await backupService.exportAuditorPack({ companyName });
      if (!res) return;
      setLastPackPath(res.filePath);
      onStatusMessage({
        text: `CA / Auditor Pack ZIP saved (${res.fileCount} files; TB ${res.tbBalanced ? 'Balanced' : 'Check Diff'}, Edit Log ${res.editLogValid ? 'Valid' : 'Check'}).`,
        isError: false
      });
    } catch (err: any) {
      onStatusMessage({ text: err?.message || 'Could not export CA / Auditor Pack.', isError: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="bg-surface border border-line rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-fg flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-accent" />
              <span>{tr('Cloud-Synced Folder Auto-Mirror')}</span>
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              {tr('Automatically mirrors every .lekhabak archive into your Google Drive, OneDrive, or Dropbox folder — zero fees.')}
            </p>
          </div>
        </div>

        <div className="text-xs bg-app border border-line rounded-lg px-3 py-2 font-mono text-fg truncate">
          {mirrorPath || tr('Not configured (local backups only)')}
        </div>

        {detected.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-fg-muted">{tr('Detected:')}</span>
            {detected.map((d) => (
              <button
                key={d.provider}
                type="button"
                disabled={busy}
                onClick={() => void handleChooseMirror(d.folderPath)}
                className="px-2 py-0.5 rounded-full border border-line bg-surface-subtle hover:border-accent text-fg font-medium"
              >
                Use {d.provider}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleChooseMirror()}
            className="px-3 py-1.5 rounded-lg border border-line bg-surface-subtle hover:border-accent text-fg font-semibold flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5 text-accent" />
            <span>{tr('Choose Cloud Folder')}</span>
          </button>
          {mirrorPath && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMirrorNow()}
                className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg font-semibold flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{tr('Mirror Now')}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleClearMirror()}
                className="px-2.5 py-1.5 rounded-lg border border-line text-fg-muted hover:text-danger flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>{tr('Clear')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-xl p-4 shadow-sm space-y-3 flex flex-col justify-between">
        <div>
          <h2 className="text-sm font-bold text-fg flex items-center gap-1.5">
            <FileArchive className="w-4 h-4 text-accent" />
            <span>{tr('1-Click CA / Auditor Pack (.zip)')}</span>
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            {tr('Bundles Trial Balance, Balance Sheet & P&L (ICAI + T-Format), GSTR-1/3B summaries, Bills Outstanding & MCA Edit Log verification into one ZIP.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            disabled={busy}
            data-testid="export-auditor-pack-btn"
            onClick={() => void handleExportAuditorPack()}
            className="px-3.5 py-2 rounded-lg bg-accent text-accent-fg font-semibold flex items-center gap-1.5"
          >
            <FileArchive className="w-4 h-4" />
            <span>{tr('Export CA / Auditor Pack (.zip)')}</span>
          </button>

          {lastPackPath && (
            <>
              <button
                type="button"
                onClick={() => { void (window as any).electronAPI?.openFile?.(lastPackPath); }}
                className="px-2.5 py-1.5 rounded-lg border border-line bg-surface-subtle text-fg font-semibold flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5 text-accent" />
                <span>Open ZIP</span>
              </button>
              <button
                type="button"
                onClick={() => { void (window as any).electronAPI?.showInFolder?.(lastPackPath); }}
                className="px-2.5 py-1.5 rounded-lg border border-line bg-surface-subtle text-fg font-semibold"
              >
                Show in Folder
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
