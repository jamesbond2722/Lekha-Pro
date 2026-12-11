/**
 * HsnAutoSuggestInput.tsx
 * ---------------------------------------------------------------------------
 * Offline HSN/SAC autosuggest backed by the FTS5 `hsnSearch` IPC query.
 * Used in Stock Item master + voucher line HSN cell.
 *
 *  - Debounced (180ms) search on 2+ chars.
 *  - Verification banner when the selected code is not yet verified against
 *    the current statutory pack (source_note empty / verified_on null).
 *  - Data input is tabbable; the "Copy code" pill, clear "Ã—" and banner
 *    "Verify" button are `tabIndex={-1}`.
 *  - Semantic tokens only.
 * ---------------------------------------------------------------------------
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ShieldCheck } from 'lucide-react';
import type { HsnSearchHit } from '../../../shared/statutoryTypes';

export interface HsnAutoSuggestInputProps {
  value: string;
  onChange: (code: string, hit?: HsnSearchHit) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  verifiedOn?: string | null;
  sourceNote?: string | null;
  autoFocus?: boolean;
  className?: string;
  api: {
    hsnSearch: (q: string) => Promise<HsnSearchHit[]>;
    hsnGetByCode: (code: string) => Promise<HsnSearchHit | null>;
  };
}

export const HsnAutoSuggestInput: React.FC<HsnAutoSuggestInputProps> = ({
  value, onChange, onBlur, placeholder, disabled, verifiedOn, sourceNote,
  autoFocus, className, api,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [hits, setHits] = useState<HsnSearchHit[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [selected, setSelected] = useState<HsnSearchHit | null>(null);
  const debounceRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Sync external value into the input when it changes from outside.
  useEffect(() => { setQuery(value); }, [value]);

  // Fetch selected hit metadata once to drive the verification banner.
  useEffect(() => {
    let cancelled = false;
    if (!value) { setSelected(null); return; }
    void api.hsnGetByCode(value).then((hit) => {
      if (!cancelled) setSelected(hit);
    }).catch(() => { if (!cancelled) setSelected(null); });
    return () => { cancelled = true; };
  }, [value, api]);

  // Debounced search.
  useEffect(() => {
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    if (!open || query.trim().length < 2) { setHits([]); return; }
    debounceRef.current = window.setTimeout(async () => {
      try {
        const result = await api.hsnSearch(query.trim());
        setHits(result);
        setActiveIdx(result.length > 0 ? 0 : -1);
      } catch {
        setHits([]);
        setActiveIdx(-1);
      }
    }, 180);
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, [query, open, api]);

  const banner = useMemo(() => {
    if (!selected) return null;
    if (!selected.isUserOverride && (verifiedOn || sourceNote)) return null;
    return (
      <div className="flex items-center gap-1 px-2 py-1 text-[11px] text-warning bg-warning/10 rounded">
        <ShieldCheck size={12} />
        <span>
          {selected.isUserOverride
            ? 'This HSN/SAC is a user override.'
            : 'Rate not yet verified against the current statutory pack. Verify before filing.'}
        </span>
      </div>
    );
  }, [selected, verifiedOn, sourceNote]);

  const pick = (hit: HsnSearchHit) => {
    setOpen(false);
    setQuery(hit.code);
    setSelected(hit);
    onChange(hit.code, hit);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => Math.min(hits.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && open && activeIdx >= 0 && hits[activeIdx]) {
      e.preventDefault();
      pick(hits[activeIdx]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className ?? ''}`}>
      <div className="flex items-center gap-1 px-2 py-1 bg-surface border border-line rounded">
        <Search size={12} className="text-fg-muted shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => { window.setTimeout(() => setOpen(false), 120); onBlur?.(); }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? 'Search HSN / SAC'}
          disabled={disabled}
          autoFocus={autoFocus}
          className="flex-1 min-w-0 bg-transparent text-sm text-fg placeholder:text-fg-muted outline-none"
        />
        {query && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => { setQuery(''); onChange(''); setHits([]); setSelected(null); }}
            className="p-0.5 text-fg-muted hover:text-danger"
            aria-label="Clear"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {banner && <div className="mt-1">{banner}</div>}

      {open && hits.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-20 left-0 right-0 mt-1 max-h-64 overflow-auto bg-surface border border-line rounded shadow-sm"
        >
          {hits.map((hit, idx) => (
            <li
              key={hit.code}
              role="option"
              aria-selected={idx === activeIdx}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(hit)}
              className={
                idx === activeIdx
                  ? 'px-2 py-1 text-sm cursor-pointer bg-accent/10 text-fg'
                  : 'px-2 py-1 text-sm cursor-pointer text-fg hover:bg-surface-muted'
              }
            >
              <div className="flex items-center justify-between">
                <span className="text-fg">{hit.code}</span>
                <span className="text-[10px] text-fg-muted tabular-nums">
                  {(hit.rateBp / 100).toFixed(2)}%
                </span>
              </div>
              <div className="text-[11px] text-fg-muted truncate">{hit.description}</div>
            </li>
          ))}
        </ul>
      )}

      {open && query.trim().length >= 2 && hits.length === 0 && (
        <div className="absolute z-20 left-0 right-0 mt-1 px-2 py-1 bg-surface border border-line rounded text-xs text-fg-muted">
          No matches. Update the statutory directory to include this code.
        </div>
      )}
    </div>
  );
};
