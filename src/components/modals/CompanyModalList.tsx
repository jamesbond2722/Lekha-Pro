import React, { useEffect, useRef } from 'react';
import { FolderOpen, Lock, Trash2 } from 'lucide-react';
import { Company } from '../../types';

interface CompanyModalListProps {
  companies: Company[];
  activeCompanyId?: string;
  selectedIndex: number;
  openingId: string | null;
  query: string;
  onSelectIndex: (index: number) => void;
  onOpen: (company: Company) => void;
  onShowInFolder?: (filePath: string) => void;
  onRequestDelete?: (company: Company) => void;
}

/**
 * Keyboard-navigable company list inside the F3 Companies dialog.
 */
export const CompanyModalList: React.FC<CompanyModalListProps> = ({
  companies,
  activeCompanyId,
  selectedIndex,
  openingId,
  query,
  onSelectIndex,
  onOpen,
  onShowInFolder,
  onRequestDelete
}) => {
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const el = rowRefs.current[selectedIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, companies.length]);

  if (companies.length === 0) {
    return (
      <div className="text-xs text-fg-muted p-3 bg-app rounded border border-line">
        {query.trim()
          ? `No company matches "${query}".`
          : 'No company files yet. Press Alt+N or click "Create New" to make the first one.'}
      </div>
    );
  }

  return (
    <div className="space-y-2" role="listbox" aria-label="All companies">
      {companies.map((comp, idx) => {
        const isCurrent = comp.id === activeCompanyId;
        const isSelected = idx === selectedIndex;

        return (
          <div
            key={comp.filePath || comp.id}
            ref={(el) => {
              rowRefs.current[idx] = el;
            }}
            role="option"
            aria-selected={isSelected}
            onClick={() => {
              onSelectIndex(idx);
              if (!isCurrent && comp.readable !== false && openingId !== comp.id) {
                onOpen(comp);
              }
            }}
            onDoubleClick={() => {
              if (!isCurrent && comp.readable !== false && openingId !== comp.id) onOpen(comp);
            }}
            className={`p-3 rounded-lg border flex items-center justify-between gap-2 transition cursor-pointer ${
              isSelected
                ? 'bg-surface border-accent ring-1 ring-accent'
                : isCurrent
                  ? 'bg-surface border-success'
                  : 'bg-app border-line hover:border-accent'
            }`}
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-fg truncate">{comp.name}</span>
                {comp.hasPassword && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-accent-soft text-accent shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Locked</span>
                  </span>
                )}
                {(comp as Company & { isRecent?: boolean }).isRecent && !isCurrent && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent/10 text-accent shrink-0">
                    Recent
                  </span>
                )}
              </div>
              <div className="text-xs text-fg-muted font-mono">
                {comp.gstin || 'Not registered'} • {comp.state || comp.fileName || 'Local file'}
              </div>
              {comp.financialYearStart && comp.financialYearEnd && (
                <div className="text-xs text-fg-muted font-mono">
                  {comp.financialYearStart} to {comp.financialYearEnd}
                </div>
              )}
              {comp.filePath && (
                <div className="text-[11px] text-fg-muted font-mono truncate" title={comp.filePath}>
                  {comp.filePath}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              {isCurrent ? (
                <span className="text-xs font-mono font-bold text-success border border-success px-2 py-0.5 rounded">
                  Open
                </span>
              ) : comp.readable === false ? (
                <span
                  className="text-xs font-mono font-bold text-danger border border-danger px-2 py-0.5 rounded"
                  title="This file could not be read. It may be damaged or not a LekhaPro file."
                >
                  Cannot read
                </span>
              ) : (
                <button
                  type="button"
                  disabled={openingId === comp.id}
                  onClick={() => onOpen(comp)}
                  className="text-xs px-3 py-1 rounded bg-surface hover:bg-app text-fg border border-line disabled:opacity-60"
                >
                  {openingId === comp.id ? 'Opening…' : 'Open'}
                </button>
              )}

              {comp.filePath && onShowInFolder && (
                <button
                  type="button"
                  onClick={() => onShowInFolder(comp.filePath!)}
                  title="Show company file in folder"
                  aria-label={`Show ${comp.name} in folder`}
                  className="p-1.5 rounded bg-surface border border-line hover:border-accent text-fg-secondary hover:text-fg"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              )}

              {comp.filePath && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => onRequestDelete(comp)}
                  title="Delete or remove this company"
                  aria-label={`Delete ${comp.name}`}
                  className="p-1.5 rounded bg-surface border border-line hover:border-danger text-danger"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
