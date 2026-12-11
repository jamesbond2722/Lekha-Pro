import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { SearchableOption } from '../common/SearchableSelect';
import { PRIMARY_PARENT_SENTINEL } from '../../shared/groupOptionHierarchy';
import { filterAndRankByQuery } from '../../utils/universalSearch';

interface GroupListPaneProps {
  options: SearchableOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/**
 * Tally-style persistent "List of Groups" right-hand reference panel inside Group Creation/Alteration.
 * Always shows "♦ Primary" at top followed by searchable alphabetical account groups.
 */
export const GroupListPane: React.FC<GroupListPaneProps> = ({ options, selectedId, onSelect }) => {
  const [filter, setFilter] = useState('');
  const [cursorIndex, setCursorIndex] = useState(-1);

  const filtered = useMemo(() => {
    const matched = filterAndRankByQuery(
      options,
      filter,
      (o) => (o.id === PRIMARY_PARENT_SENTINEL ? 'Primary' : o.label),
      (o) => [o.label, o.subLabel, o.searchText]
    );
    const primary = matched.filter((o) => o.id === PRIMARY_PARENT_SENTINEL);
    const others = matched
      .filter((o) => o.id !== PRIMARY_PARENT_SENTINEL)
      .sort((a, b) => a.label.localeCompare(b.label));
    return [...primary, ...others];
  }, [options, filter]);

  const activeIdx = cursorIndex >= 0 ? Math.min(cursorIndex, Math.max(0, filtered.length - 1)) : -1;

  const handleFilterKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setCursorIndex((prev) => (prev < 0 ? 0 : Math.min(filtered.length - 1, prev + 1)));
    } else if (e.key === 'ArrowUp' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      setCursorIndex((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Enter' && filtered.length > 0) {
      e.preventDefault();
      e.stopPropagation();
      const target = filtered[activeIdx >= 0 ? activeIdx : 0];
      if (target) onSelect(target.id);
    }
  };

  return (
    <aside
      aria-label="List of Groups"
      className="border border-line rounded-lg bg-app flex flex-col overflow-hidden max-h-[380px]"
    >
      <div className="px-2.5 py-1.5 bg-accent text-accent-fg text-[11px] font-bold flex items-center justify-between">
        <span>List of Groups</span>
        <button
          type="button"
          onClick={() => onSelect(PRIMARY_PARENT_SENTINEL)}
          className="text-[10px] underline opacity-90 hover:opacity-100"
        >
          ♦ Primary
        </button>
      </div>

      <div className="p-1.5 border-b border-line bg-surface">
        <div className="relative">
          <Search className="w-3 h-3 text-fg-muted absolute left-2 top-2" />
          <input
            type="text"
            aria-label="Filter list of groups"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setCursorIndex(0);
            }}
            onKeyDown={handleFilterKeyDown}
            placeholder="Filter groups... (↑↓ Enter)"
            className="w-full bg-app border border-line focus:border-accent rounded pl-6 pr-2 py-1 text-[11px] text-fg focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-line/50">
        {filtered.length === 0 ? (
          <div className="p-3 text-center text-[11px] text-fg-muted">No matching group</div>
        ) : (
          filtered.map((opt, idx) => {
            const isPrimary = opt.id === PRIMARY_PARENT_SENTINEL;
            const isSelected = opt.id === selectedId || idx === activeIdx;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt.id)}
                className={`w-full text-left px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-1 transition ${
                  isSelected
                    ? 'bg-accent text-accent-fg font-bold'
                    : 'hover:bg-surface-subtle text-fg'
                }`}
              >
                <span className="truncate">{isPrimary ? '♦ Primary' : opt.label}</span>
                {opt.subLabel && !isPrimary && (
                  <span className={`text-[9px] shrink-0 ${isSelected ? 'opacity-90' : 'text-fg-muted'}`}>
                    {opt.subLabel}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="px-2.5 py-1 bg-surface border-t border-line text-[10px] font-mono text-fg-muted flex justify-between">
        <span>{filtered.length} groups</span>
        <span>↑↓ / Click to pick Under</span>
      </div>
    </aside>
  );
};
