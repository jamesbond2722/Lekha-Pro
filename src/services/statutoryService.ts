import { runDbQuery } from './dbBridge';
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../shared/statutoryTypes';
import type { BulkHsnStockRow } from '../components/statutory/BulkHsnUpdaterView';
import type { TdsTcsRow } from '../components/statutory/TdsTcsRatesTab';

export const statutoryService = {
  hsnSearch(q: string, limit = 20): Promise<HsnSearchHit[]> {
    return runDbQuery<HsnSearchHit[]>('hsnSearch', { q, limit });
  },

  hsnGetByCode(code: string): Promise<HsnSearchHit | null> {
    return runDbQuery<HsnSearchHit | null>('hsnGetByCode', { code });
  },

  statutoryPackPreview(
    source: StatutoryPackSource,
    options: StatutoryPackImportOptions,
  ): Promise<StatutoryPackPreview> {
    return runDbQuery<StatutoryPackPreview>('statutoryPackPreview', { source, options });
  },

  statutoryPackCommit(
    source: StatutoryPackSource,
    options: StatutoryPackImportOptions,
  ): Promise<StatutoryPackCommitResult> {
    return runDbQuery<StatutoryPackCommitResult>('statutoryPackCommit', { source, options });
  },

  statutoryPackHistory(packKind?: string, limit = 100): Promise<Array<Record<string, unknown>>> {
    return runDbQuery<Array<Record<string, unknown>>>('statutoryPackHistory', { packKind, limit });
  },

  hsnUpsertMany(
    records: Array<Record<string, unknown>>,
    force = false,
  ): Promise<{ added: number; updated: number; skippedDueToUserOverride: number; unchanged: number }> {
    return runDbQuery('hsnUpsertMany', { records, force });
  },

  hsnMarkOverride(code: string, notes?: string): Promise<{ ok: boolean }> {
    return runDbQuery<{ ok: boolean }>('hsnMarkOverride', { code, notes });
  },

  async bulkApplyHsn(changes: Array<{ itemId: string; newHsn: string }>): Promise<void> {
    await runDbQuery('bulkApplyHsn', { changes });
  },

  loadBulkHsnRows(): Promise<BulkHsnStockRow[]> {
    return runDbQuery<BulkHsnStockRow[]>('loadBulkHsnRows', {});
  },

  loadTdsTcsOverrides(kind: 'TDS' | 'TCS'): Promise<TdsTcsRow[]> {
    return runDbQuery<TdsTcsRow[]>('loadTdsTcsOverrides', { kind });
  },

  async saveTdsTcsOverride(kind: 'TDS' | 'TCS', section: string, patch: Partial<TdsTcsRow>): Promise<void> {
    await runDbQuery('saveTdsTcsOverride', { kind, section, patch });
  },
};
