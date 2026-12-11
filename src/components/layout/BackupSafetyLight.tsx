import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';

export type BackupLightLevel = 'green' | 'amber' | 'red';

export interface BackupLightEvaluation {
  level: BackupLightLevel;
  label: string;
  detail: string;
}

export const BACKUP_CHANGED_EVENT = 'lekha:backup-changed';

export function formatBackupTimeLabel(parsedMs: number): string {
  try {
    return new Date(parsedMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'today';
  }
}

export function extractLastBackupIso(res: unknown): string | null {
  if (!res || typeof res !== 'object') return null;
  const obj = res as {
    success?: boolean;
    data?: { lastBackupAt?: string | null };
    lastBackupAt?: string | null;
  };
  if (obj.success === false) return null;
  if (obj.data && typeof obj.data === 'object' && 'lastBackupAt' in obj.data) {
    return obj.data.lastBackupAt ?? null;
  }
  return obj.lastBackupAt ?? null;
}

export function evaluateBackupSafety(
  lastBackupIso: string | null,
  nowMs: number = Date.now(),
  amberAfterDays: number = 1,
  redAfterDays: number = 7
): BackupLightEvaluation {
  if (!lastBackupIso) {
    return {
      level: 'red',
      label: 'No backup yet',
      detail: 'No backup found for this company. Click to create a safe backup now.'
    };
  }
  const parsedMs = Date.parse(lastBackupIso);
  if (Number.isNaN(parsedMs)) {
    return {
      level: 'red',
      label: 'Backup check needed',
      detail: 'Could not read last backup date. Click to create a fresh backup now.'
    };
  }
  const ageDays = Math.max(0, Math.floor((nowMs - parsedMs) / (24 * 60 * 60 * 1000)));
  const formattedFull = new Date(parsedMs).toLocaleString();

  if (ageDays >= redAfterDays) {
    return {
      level: 'red',
      label: `Backup ${ageDays}d old`,
      detail: `Last backup was ${ageDays} days ago (${formattedFull}). Click to back up now.`
    };
  }
  if (ageDays >= amberAfterDays) {
    return {
      level: 'amber',
      label: `Backup ${ageDays}d ago`,
      detail: `Last backup: ${formattedFull}. Click to back up now.`
    };
  }
  return {
    level: 'green',
    label: `Backed up ${formatBackupTimeLabel(parsedMs)}`,
    detail: `Last backup: ${formattedFull}. Click to open Backup & Restore.`
  };
}

interface BackupApi {
  getStatus?: (opts?: { destinationDir?: string; companyFilePath?: string }) => Promise<unknown>;
  create?: (opts?: {
    companyFilePath?: string;
    destinationDir?: string;
    companyName?: string;
  }) => Promise<{
    success?: boolean;
    data?: { manifest?: { createdAt?: string } };
    error?: string;
  }>;
}

interface BackupSafetyLightProps {
  companyFilePath?: string;
  companyName?: string;
  onOpenBackupScreen: () => void;
}

export const BackupSafetyLight: React.FC<BackupSafetyLightProps> = ({
  companyFilePath,
  companyName,
  onOpenBackupScreen
}) => {
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const getBackupApi = (): BackupApi | undefined =>
    (window as { lekhaDb?: { backup?: BackupApi } }).lekhaDb?.backup;

  const refreshStatus = useCallback(async () => {
    const api = getBackupApi();
    if (!api?.getStatus) return;
    try {
      const res = await api.getStatus({ destinationDir: 'default' });
      setLastBackupAt(extractLastBackupIso(res));
      setErrorMsg(null);
    } catch {
      setLastBackupAt(null);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [companyFilePath, refreshStatus]);

  useEffect(() => {
    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ createdAt?: string }>).detail;
      if (detail?.createdAt) {
        setLastBackupAt(detail.createdAt);
        setErrorMsg(null);
      } else {
        void refreshStatus();
      }
    };
    window.addEventListener(BACKUP_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(BACKUP_CHANGED_EVENT, onChanged);
  }, [refreshStatus]);

  const status = evaluateBackupSafety(lastBackupAt);

  const handleClick = async () => {
    if (isBackingUp) return;
    const api = getBackupApi();
    // If already backed up today (green), open Backup & Restore screen.
    // Otherwise, run an immediate one-click backup right from the status bar.
    if (status.level === 'green' || !api?.create) {
      onOpenBackupScreen();
      return;
    }

    setIsBackingUp(true);
    setErrorMsg(null);
    try {
      const res = await api.create({
        companyFilePath: companyFilePath || 'active',
        destinationDir: 'default',
        companyName
      });
      if (res && res.success === false) {
        setErrorMsg(res.error || 'Backup failed.');
        onOpenBackupScreen();
        return;
      }
      const createdAt = res?.data?.manifest?.createdAt || new Date().toISOString();
      setLastBackupAt(createdAt);
      window.dispatchEvent(
        new CustomEvent(BACKUP_CHANGED_EVENT, { detail: { createdAt } })
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Backup failed.');
      onOpenBackupScreen();
    } finally {
      setIsBackingUp(false);
    }
  };

  const colorClass = isBackingUp
    ? 'text-accent'
    : status.level === 'green'
      ? 'text-success'
      : status.level === 'amber'
        ? 'text-warning'
        : 'text-danger font-semibold';

  const Icon =
    status.level === 'green'
      ? ShieldCheck
      : status.level === 'amber'
        ? ShieldQuestion
        : ShieldAlert;

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={isBackingUp}
      title={errorMsg ? `Backup error: ${errorMsg}` : status.detail}
      className={`inline-flex items-center gap-1 hover:underline transition shrink-0 disabled:opacity-70 ${colorClass}`}
    >
      {isBackingUp ? (
        <Loader2 className="w-3 h-3 shrink-0 animate-spin" />
      ) : (
        <Icon className="w-3 h-3 shrink-0" />
      )}
      <span>{isBackingUp ? 'Backing up…' : status.label}</span>
    </button>
  );
};
