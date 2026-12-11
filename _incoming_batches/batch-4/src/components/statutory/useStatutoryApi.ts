/**
 * useStatutoryApi.ts
 * ---------------------------------------------------------------------------
 * Adapter hook that binds `window.api.*` (via `statutoryService`) to the
 * `api` prop shape every Batch-4 view expects. Single wiring point â€” the
 * view components stay oblivious to IPC.
 *
 * Returns a stable object (useMemo) so consumers do not re-render on every
 * parent render.
 * ---------------------------------------------------------------------------
 */
import { useMemo } from 'react';
import { statutoryService } from '../../services/statutoryService';
import type { HsnSearchHit } from '../../../shared/statutoryTypes';

export interface BulkHsnRowApi {
  itemId: string;
  itemName: string;
  currentHsn: string;
  gstRateBp: number;
}

export interface TdsTcsRowApi {
  section_code: string;
  kind: 'TDS' | 'TCS';
  rate_bp_company: number | null;
  rate_bp_no_pan: number | null;
  threshold_single_paise: number | null;
  threshold_annual_paise: number | null;
  notes: string | null;
}

export interface StatutoryApi {
  hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
  hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
  hsnUpsertMany: (
    records: Array<Record<string, unknown>>,
    force?: boolean,
  ) => Promise<{ added: number; updated: number; skippedDueToUserOverride: number; unchanged: number }>;
  hsnMarkOverride: (code: string, notes?: string) => Promise<{ ok: boolean }>;
  statutoryPackPreview: typeof statutoryService.statutoryPackPreview;
  statutoryPackCommit: typeof statutoryService.statutoryPackCommit;
  statutoryPackHistory: typeof statutoryService.statutoryPackHistory;
  bulkApplyHsn: (changes: Array<{ itemId: string; newHsn: string }>) => Promise<void>;
  loadBulkHsnRows: () => Promise<BulkHsnRowApi[]>;
  loadTdsTcsOverrides: (kind: 'TDS' | 'TCS') => Promise<TdsTcsRowApi[]>;
  saveTdsTcsOverride: (
    kind: 'TDS' | 'TCS',
    section: string,
    patch: Partial<TdsTcsRowApi>,
  ) => Promise<void>;
}

export function useStatutoryApi(): StatutoryApi {
  return useMemo<StatutoryApi>(() => ({
    hsnSearch: statutoryService.hsnSearch,
    hsnGetByCode: statutoryService.hsnGetByCode,
    hsnUpsertMany: statutoryService.hsnUpsertMany,
    hsnMarkOverride: statutoryService.hsnMarkOverride,
    statutoryPackPreview: statutoryService.statutoryPackPreview,
    statutoryPackCommit: statutoryService.statutoryPackCommit,
    statutoryPackHistory: statutoryService.statutoryPackHistory,
    bulkApplyHsn: statutoryService.bulkApplyHsn,
    loadBulkHsnRows: async () => (await statutoryService.loadBulkHsnRows()) as BulkHsnRowApi[],
    loadTdsTcsOverrides: async (kind) =>
      (await statutoryService.loadTdsTcsOverrides(kind)) as unknown as TdsTcsRowApi[],
    saveTdsTcsOverride: (kind, section, patch) =>
      statutoryService.saveTdsTcsOverride(
        kind,
        section,
        patch as unknown as Record<string, unknown>,
      ),
  }), []);
}

/**
 * Convenience accessor for the HSN autosuggest sub-API (used by voucher HSN
 * cells and stock-item master â€” they only need search + lookup).
 */
export function useHsnLookupApi() {
  return useMemo(
    () => ({
      hsnSearch: statutoryService.hsnSearch,
      hsnGetByCode: statutoryService.hsnGetByCode,
    }),
    [],
  );
}
