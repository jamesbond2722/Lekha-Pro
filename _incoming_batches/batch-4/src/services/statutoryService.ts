/**
 * statutoryService.ts
 * ---------------------------------------------------------------------------
 * Renderer-side service for Batch 4 statutory directory queries. Wraps
 * `window.api.*` so React components never call IPC directly (spec Â§3.3:
 * React -> services -> window.api.* -> ipcHandlers -> engine -> SQLite).
 *
 * Each function throws a typed error on failure so callers can show a calm
 * message instead of an opaque IPC rejection.
 * ---------------------------------------------------------------------------
 */
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../shared/statutoryTypes';

export class StatutoryServiceError extends Error {
  readonly kind: string;
  constructor(kind: string, message: string) {
    super(message);
    this.name = 'StatutoryServiceError';
    this.kind = kind;
  }
}

interface WindowApi {
  hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
  hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
  hsnUpsertMany: (
    records: Array<Record<string, unknown>>,
    force?: boolean,
  ) => Promise<{
    added: number;
    updated: number;
    skippedDueToUserOverride: number;
    unchanged: number;
  }>;
  hsnMarkOverride: (code: string, notes?: string) => Promise<{ ok: boolean }>;
  statutoryPackPreview: (
    source: StatutoryPackSource,
    options: StatutoryPackImportOptions,
  ) => Promise<StatutoryPackPreview>;
  statutoryPackCommit: (
    source: StatutoryPackSource,
    options: StatutoryPackImportOptions,
  ) => Promise<StatutoryPackCommitResult>;
  statutoryPackHistory: (
    packKind?: string,
  ) => Promise<Array<Record<string, unknown>>>;
  bulkApplyHsn: (
    changes: Array<{ itemId: string; newHsn: string }>,
  ) => Promise<void>;
  loadBulkHsnRows: () => Promise<Array<{
    itemId: string;
    itemName: string;
    currentHsn: string;
    gstRateBp: number;
  }>>;
  loadTdsTcsOverrides: (
    kind: 'TDS' | 'TCS',
  ) => Promise<Array<Record<string, unknown>>>;
  saveTdsTcsOverride: (
    kind: 'TDS' | 'TCS',
    section: string,
    patch: Record<string, unknown>,
  ) => Promise<void>;
}

function getApi(): WindowApi {
  const api = (window as unknown as { api?: WindowApi }).api;
  if (!api) {
    throw new StatutoryServiceError('NO_API', 'window.api is not available. Check preload.cjs.');
  }
  return api;
}

async function wrap<T>(kind: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new StatutoryServiceError(kind, (e as Error).message);
  }
}

export const statutoryService = {
  hsnSearch: (q: string) =>
    wrap('hsnSearch', () => getApi().hsnSearch(q)),

  hsnGetByCode: (code: string) =>
    wrap('hsnGetByCode', () => getApi().hsnGetByCode(code)),

  hsnUpsertMany: (records: Array<Record<string, unknown>>, force?: boolean) =>
    wrap('hsnUpsertMany', () => getApi().hsnUpsertMany(records, force)),

  hsnMarkOverride: (code: string, notes?: string) =>
    wrap('hsnMarkOverride', () => getApi().hsnMarkOverride(code, notes)),

  statutoryPackPreview: (source: StatutoryPackSource, options: StatutoryPackImportOptions) =>
    wrap('statutoryPackPreview', () => getApi().statutoryPackPreview(source, options)),

  statutoryPackCommit: (source: StatutoryPackSource, options: StatutoryPackImportOptions) =>
    wrap('statutoryPackCommit', () => getApi().statutoryPackCommit(source, options)),

  statutoryPackHistory: (packKind?: string) =>
    wrap('statutoryPackHistory', () => getApi().statutoryPackHistory(packKind)),

  bulkApplyHsn: (changes: Array<{ itemId: string; newHsn: string }>) =>
    wrap('bulkApplyHsn', () => getApi().bulkApplyHsn(changes)),

  loadBulkHsnRows: () =>
    wrap('loadBulkHsnRows', () => getApi().loadBulkHsnRows()),

  loadTdsTcsOverrides: (kind: 'TDS' | 'TCS') =>
    wrap('loadTdsTcsOverrides', () => getApi().loadTdsTcsOverrides(kind)),

  saveTdsTcsOverride: (
    kind: 'TDS' | 'TCS',
    section: string,
    patch: Record<string, unknown>,
  ) => wrap('saveTdsTcsOverride', () => getApi().saveTdsTcsOverride(kind, section, patch)),
};
