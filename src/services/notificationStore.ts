/**
 * src/services/notificationStore.ts
 * ---------------------------------------------------------------------------
 * Phase 2A Shared Feedback Engine (F5):
 *   - Unified Toast & Notification History store backed by SQLite app_settings
 *     (zero localStorage usage, AGENTS.md Rule 8).
 *   - Supports success, info, warning, and error notifications with optional
 *     action buttons ("Open file", "Show in folder", or non-accounting "Undo").
 *   - Retains the latest 50 notifications in SQLite history.
 * ---------------------------------------------------------------------------
 */

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onAction: () => void | Promise<void>;
}

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
  createdAt: string;
  action?: ToastAction;
  autoCloseMs?: number;
}

export interface PersistedNotification {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
  createdAt: string;
  read: boolean;
}

const HISTORY_SETTING_KEY = 'notification_history_v1';
const MAX_HISTORY_ITEMS = 50;

type StoreListener = () => void;
const listeners = new Set<StoreListener>();

let activeToasts: ToastItem[] = [];
let historyItems: PersistedNotification[] = [];
let seq = 1;

function emit() {
  for (const fn of listeners) fn();
}

export function subscribeNotifications(fn: StoreListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getActiveToasts(): ToastItem[] {
  return activeToasts;
}

export function getNotificationHistory(): PersistedNotification[] {
  return historyItems;
}

export function getUnreadNotificationCount(): number {
  return historyItems.filter((n) => !n.read).length;
}

async function persistHistoryToSqlite(): Promise<void> {
  const api = (window as { lekhaDb?: { setAppSetting?: (k: string, v: string) => Promise<unknown> } }).lekhaDb;
  if (!api?.setAppSetting) return;
  try {
    await api.setAppSetting(HISTORY_SETTING_KEY, JSON.stringify(historyItems.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Non-fatal; in-memory state remains intact
  }
}

export async function hydrateNotificationHistory(): Promise<void> {
  const api = (window as { lekhaDb?: { getAppSettings?: () => Promise<Record<string, string>> } }).lekhaDb;
  if (!api?.getAppSettings) return;
  try {
    const settings = await api.getAppSettings();
    const raw = settings?.[HISTORY_SETTING_KEY];
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      historyItems = parsed.slice(0, MAX_HISTORY_ITEMS);
      emit();
    }
  } catch {
    // Ignore malformed history JSON
  }
}

export function pushToast(input: Omit<ToastItem, 'id' | 'createdAt'>): string {
  const id = `toast_${Date.now()}_${seq++}`;
  const createdAt = new Date().toISOString();
  const autoCloseMs = input.autoCloseMs ?? (input.tone === 'error' ? 0 : 4500);
  const toast: ToastItem = { ...input, id, createdAt, autoCloseMs };

  activeToasts = [toast, ...activeToasts].slice(0, 4);
  historyItems = [
    { id, tone: input.tone, title: input.title, detail: input.detail, createdAt, read: false },
    ...historyItems,
  ].slice(0, MAX_HISTORY_ITEMS);

  emit();
  void persistHistoryToSqlite();

  if (autoCloseMs > 0 && typeof setTimeout === 'function') {
    setTimeout(() => {
      dismissToast(id);
    }, autoCloseMs);
  }
  return id;
}

export function dismissToast(id: string): void {
  const next = activeToasts.filter((t) => t.id !== id);
  if (next.length !== activeToasts.length) {
    activeToasts = next;
    emit();
  }
}

export function markAllNotificationsRead(): void {
  historyItems = historyItems.map((n) => ({ ...n, read: true }));
  emit();
  void persistHistoryToSqlite();
}

export function clearNotificationHistory(): void {
  historyItems = [];
  emit();
  void persistHistoryToSqlite();
}
