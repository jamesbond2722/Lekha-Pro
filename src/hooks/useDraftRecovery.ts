import { useCallback, useEffect, useRef, useState } from 'react';

export interface ClientRecoverySnapshot {
  companyId: string;
  voucherType: string;
  partyName: string;
  totalPaise: number;
  savedAt: string;
  draftPayload: Record<string, unknown>;
}

const KEY_PREFIX = 'voucher_recovery_draft:';

interface UseDraftRecoveryOptions {
  companyId?: string;
  isDirty: boolean;
  isDisplayMode?: boolean;
  editingVoucherId?: string;
  voucherType: string;
  partyName: string;
  totalPaise: number;
  draftPayload: Record<string, unknown>;
  onRestorePayload: (payload: Record<string, unknown>) => void;
}

/**
 * Phase 1B (F4.2):
 * Auto-saves dirty unposted voucher state to SQLite app_settings via IPC
 * (never localStorage) and offers one-click recovery after unexpected exit.
 */
export function useDraftRecovery(opts: UseDraftRecoveryOptions) {
  const {
    companyId,
    isDirty,
    isDisplayMode = false,
    editingVoucherId,
    voucherType,
    partyName,
    totalPaise,
    draftPayload,
    onRestorePayload,
  } = opts;

  const [pendingDraft, setPendingDraft] = useState<ClientRecoverySnapshot | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const storageKey = companyId ? `${KEY_PREFIX}${companyId}` : null;

  useEffect(() => {
    if (!storageKey) {
      setPendingDraft(null);
      return;
    }
    let cancelled = false;
    const api = (window as { lekhaDb?: { getAppSettings?: () => Promise<Record<string, string>> } }).lekhaDb;
    if (!api?.getAppSettings) return;

    void api.getAppSettings().then((all) => {
      if (cancelled || !all) return;
      const raw = all[storageKey];
      if (!raw || !raw.trim()) {
        setPendingDraft(null);
        return;
      }
      try {
        const parsed = JSON.parse(raw) as ClientRecoverySnapshot;
        if (parsed && parsed.draftPayload) setPendingDraft(parsed);
      } catch {
        setPendingDraft(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || !companyId || !isDirty || isDisplayMode || editingVoucherId) return;
    if (totalPaise <= 0 && !partyName.trim()) return;

    const api = (window as { lekhaDb?: { setAppSetting?: (k: string, v: string) => Promise<unknown> } }).lekhaDb;
    if (!api?.setAppSetting) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const snap: ClientRecoverySnapshot = {
        companyId,
        voucherType,
        partyName,
        totalPaise: Math.round(totalPaise),
        savedAt: new Date().toISOString(),
        draftPayload,
      };
      void api.setAppSetting?.(storageKey, JSON.stringify(snap));
    }, 3000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [storageKey, companyId, isDirty, isDisplayMode, editingVoucherId, voucherType, partyName, totalPaise, draftPayload]);

  const clearSavedSnapshot = useCallback(async () => {
    setPendingDraft(null);
    if (!storageKey) return;
    const api = (window as { lekhaDb?: { setAppSetting?: (k: string, v: string) => Promise<unknown> } }).lekhaDb;
    await api?.setAppSetting?.(storageKey, '');
  }, [storageKey]);

  const restorePendingDraft = useCallback(() => {
    if (!pendingDraft) return;
    onRestorePayload(pendingDraft.draftPayload);
    setPendingDraft(null);
  }, [pendingDraft, onRestorePayload]);

  return {
    pendingDraft,
    restorePendingDraft,
    discardPendingDraft: clearSavedSnapshot,
    clearAfterSave: clearSavedSnapshot,
  };
}
