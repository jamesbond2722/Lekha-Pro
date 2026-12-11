import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { SearchableSelect } from '../common/SearchableSelect';
import { formatDrCrPaise } from './LedgerStatementTable';
import { useTranslation } from '../../i18n/LanguageContext';
import type { Ledger } from '../../types';
import type { MultiFilterSpec } from '../../shared/reportMultiFilter';

interface Props {
  ledgers: Ledger[];
  selectedLedgerId: string;
  onSelectLedger: (id: string) => void;
  searchRef: React.RefObject<HTMLInputElement>;
  filterSpec: MultiFilterSpec;
  onChangeFilterSpec: React.Dispatch<React.SetStateAction<MultiFilterSpec>>;
  onClearAllFilters: () => void;
  activeFilters: number;
  monthOverride: { from: string; to: string } | null;
  onClearMonthOverride: () => void;
  hiddenCount: number;
  onRestoreHidden: () => void;
  openingPaise: number;
  closingPaise: number;
}

export const LedgerStatementFilterStrip: React.FC<Props> = ({
  ledgers,
  selectedLedgerId,
  onSelectLedger,
  searchRef,
  filterSpec,
  onChangeFilterSpec,
  onClearAllFilters,
  activeFilters,
  monthOverride,
  onClearMonthOverride,
  hiddenCount,
  onRestoreHidden,
  openingPaise,
  closingPaise
}) => {
  const { tr, tm } = useTranslation();

  return (
    <div className="shrink-0 bg-surface border border-line rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
        <label className="text-xs font-semibold text-fg-secondary shrink-0">{tr('Ledger')}:</label>
        <div className="min-w-[220px] max-w-[300px] flex-1">
          <SearchableSelect
            ariaLabel="Switch ledger"
            value={selectedLedgerId}
            options={ledgers.map((l) => {
              const loc = tm(l.name, l.localName);
              const grpLoc = l.groupName ? tm(l.groupName) : undefined;
              return {
                id: l.id,
                label: loc,
                subLabel: grpLoc,
                searchText: `${l.name} ${loc} ${l.groupName || ''} ${grpLoc || ''} ${l.alias || ''}`
              };
            })}
            onChange={onSelectLedger}
            placeholder={tr('Search ledger account...')}
            className="font-semibold"
          />
        </div>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-fg-muted" />
          <input
            ref={searchRef}
            type="text"
            aria-label="Filter ledger entries"
            value={filterSpec.quickText}
            onChange={(e) => onChangeFilterSpec((p) => ({ ...p, quickText: e.target.value }))}
            placeholder={tr('Filter particulars, vch no... (Ctrl+F)')}
            className="w-full bg-app border border-line rounded pl-8 pr-2 py-1 text-fg"
          />
        </div>

        {monthOverride && (
          <button
            type="button"
            onClick={onClearMonthOverride}
            className="px-2 py-1 rounded border border-accent text-accent font-mono"
          >
            {tr('Full Period')}
          </button>
        )}
        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={onRestoreHidden}
            className="px-2 py-1 rounded border border-warning text-warning font-mono"
          >
            {tr('Restore')} ({hiddenCount}) Alt+U
          </button>
        )}
        {activeFilters > 0 && (
          <button
            type="button"
            onClick={onClearAllFilters}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line text-fg-muted hover:text-fg"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{tr('Clear')}</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 font-mono">
        <span><span className="text-fg-muted">{tr('Opening:')} </span><strong className="text-fg">{formatDrCrPaise(openingPaise)}</strong></span>
        <span><span className="text-fg-muted">{tr('Closing:')} </span><strong className="text-accent">{formatDrCrPaise(closingPaise)}</strong></span>
      </div>
    </div>
  );
};
