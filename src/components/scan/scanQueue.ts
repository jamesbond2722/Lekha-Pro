import type { ScanFileKind } from './scanFileTypes';

export type ScanItemStatus = 'waiting' | 'reading' | 'ready' | 'failed';

export interface ScanQueueItem {
  id: string;
  file: File;
  kind: ScanFileKind;
  status: ScanItemStatus;
  progress: number; // 0..100
  error?: string;
}

export type ScanQueueAction =
  | { type: 'add'; items: ScanQueueItem[] }
  | { type: 'start'; id: string }
  | { type: 'progress'; id: string; progress: number }
  | { type: 'ready'; id: string }
  | { type: 'fail'; id: string; error: string }
  | { type: 'remove'; id: string };

/** Builds a queue row. A file that is already known to be unusable goes in as 'failed' with its message. */
export function makeQueueItem(id: string, file: File, kind: ScanFileKind, error?: string): ScanQueueItem {
  if (error) return { id, file, kind, status: 'failed', progress: 0, error };
  return { id, file, kind, status: 'waiting', progress: 0 };
}

function clampProgress(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}

function change(state: ScanQueueItem[], id: string, from: ScanItemStatus[], patch: (i: ScanQueueItem) => ScanQueueItem) {
  const idx = state.findIndex((i) => i.id === id);
  if (idx < 0 || !from.includes(state[idx].status)) return state; // unknown id or wrong state: ignore
  const next = state.slice();
  next[idx] = patch(state[idx]);
  return next;
}

export function scanQueueReducer(state: ScanQueueItem[], action: ScanQueueAction): ScanQueueItem[] {
  switch (action.type) {
    case 'add': {
      const known = new Set(state.map((i) => i.id));
      const fresh = action.items.filter((i) => !known.has(i.id));
      return fresh.length ? [...state, ...fresh] : state;
    }
    case 'start':
      return change(state, action.id, ['waiting'], (i) => ({ ...i, status: 'reading', progress: 0, error: undefined }));
    case 'progress':
      return change(state, action.id, ['reading'], (i) => ({ ...i, progress: clampProgress(action.progress) }));
    case 'ready':
      return change(state, action.id, ['reading'], (i) => ({ ...i, status: 'ready', progress: 100, error: undefined }));
    case 'fail':
      return change(state, action.id, ['waiting', 'reading'], (i) => ({ ...i, status: 'failed', error: action.error }));
    case 'remove': {
      // A file that is being read cannot be removed until it finishes.
      const row = state.find((i) => i.id === action.id);
      if (!row || row.status === 'reading') return state;
      return state.filter((i) => i.id !== action.id);
    }
    default:
      return state;
  }
}

export function isQueueBusy(state: ScanQueueItem[]): boolean {
  return state.some((i) => i.status === 'reading');
}

export function nextWaiting(state: ScanQueueItem[]): ScanQueueItem | undefined {
  return state.find((i) => i.status === 'waiting');
}
