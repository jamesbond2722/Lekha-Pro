/**
 * StatutoryRatesManagerView.tsx
 * ---------------------------------------------------------------------------
 * Top-level statutory rates manager. Composes:
 *   Tab 1 â€” HSN import + bulk re-map (HsnImportTab)
 *   Tab 2 â€” TDS / TCS rate overrides (TdsTcsRatesTab)
 *
 * Semantic tokens only; non-data buttons tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useState } from 'react';
import { HsnImportTab } from './HsnImportTab';
import { TdsTcsRatesTab } from './TdsTcsRatesTab';
import type {
  HsnSearchHit,
  StatutoryPackCommitResult,
  StatutoryPackImportOptions,
  StatutoryPackPreview,
  StatutoryPackSource,
} from '../../../shared/statutoryTypes';

type TabId = 'hsn' | 'tds_tcs';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'hsn',     label: 'HSN / SAC' },
  { id: 'tds_tcs', label: 'TDS / TCS Rates' },
];

export interface StatutoryRatesManagerViewProps {
  api: {
    hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
    hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
    statutoryPackPreview: (
      source: StatutoryPackSource,
      options: StatutoryPackImportOptions,
    ) => Promise<StatutoryPackPreview>;
    statutoryPackCommit: (
      source: StatutoryPackSource,
      options: StatutoryPackImportOptions,
    ) => Promise<StatutoryPackCommitResult>;
    statutoryPackHistory: (packKind?: string) => Promise<Array<Record<string, unknown>>>;
    hsnUpsertMany: (
      records: Array<Record<string, unknown>>,
      force?: boolean,
    ) => Promise<{ added: number; updated: number; skippedDueToUserOverride: number; unchanged: number }>;
    bulkApplyHsn: (changes: Array<{ itemId: string; newHsn: string }>) => Promise<void>;
    loadBulkHsnRows: () => Promise<Array<{ itemId: string; itemName: string; currentHsn: string; gstRateBp: number }>>;
    loadTdsTcsOverrides: (kind: 'TDS' | 'TCS') => Promise<Array<Record<string, unknown>>>;
    saveTdsTcsOverride: (kind: 'TDS' | 'TCS', section: string, patch: Record<string, unknown>) => Promise<void>;
  };
  formatRate: (bp: number) => string;
  formatPaise?: (paise: number) => string;
}

export const StatutoryRatesManagerView: React.FC<StatutoryRatesManagerViewProps> = ({
  api, formatRate, formatPaise,
}) => {
  const [tab, setTab] = useState<TabId>('hsn');
  return (
    <div className="p-3 space-y-3">
      <div className="text-base text-fg font-medium">Statutory Rates &amp; Packs</div>
      <div className="flex items-center gap-2 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            tabIndex={-1}
            onClick={() => setTab(t.id)}
            className={
              tab === t.id
                ? 'px-2 py-1 text-xs text-fg bg-surface-muted border-b-2 border-accent'
                : 'px-2 py-1 text-xs text-fg-muted hover:text-fg'
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'hsn' && (
        <HsnImportTab
          api={{
            hsnSearch: api.hsnSearch,
            hsnGetByCode: api.hsnGetByCode,
            statutoryPackPreview: api.statutoryPackPreview,
            statutoryPackCommit: api.statutoryPackCommit,
            statutoryPackHistory: api.statutoryPackHistory,
            hsnUpsertMany: api.hsnUpsertMany,
            bulkApplyHsn: api.bulkApplyHsn,
            loadBulkHsnRows: api.loadBulkHsnRows,
          }}
          formatRate={formatRate}
        />
      )}
      {tab === 'tds_tcs' && (
        <TdsTcsRatesTab
          api={{
            loadTdsTcsOverrides: api.loadTdsTcsOverrides,
            saveTdsTcsOverride: api.saveTdsTcsOverride,
          }}
          formatRate={formatRate}
          formatPaise={formatPaise}
        />
      )}
    </div>
  );
};
