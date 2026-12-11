import React from 'react';
import { FolderOpen, Lock, Search, Trash2, Unlock } from 'lucide-react';
import type { Company } from '../../types';

export type StartCompanyItem = Company & {
  exists?: boolean;
  lastModifiedMs?: number;
};

interface StartCompanyListProps {
  companies: StartCompanyItem[];
  query: string;
  onQueryChange: (q: string) => void;
  openingPath: string | null;
  onOpen: (comp: StartCompanyItem) => void;
  onShowInFolder: (filePath: string) => void;
  onRequestDelete: (comp: StartCompanyItem) => void;
}

export const StartCompanyList: React.FC<StartCompanyListProps> = ({
  companies,
  query,
  onQueryChange,
  openingPath,
  onOpen,
  onShowInFolder,
  onRequestDelete
}) => {
  const q = query.trim().toLowerCase();
  const visible = q
    ? companies.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q) ||
          (c.filePath || '').toLowerCase().includes(q)
      )
    : companies;

  return (
    <div className="bg-surface border border-line rounded-2xl p-4 md:p-5 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-fg">Your Companies on This Computer ({companies.length})</h2>
          <p className="text-xs text-fg-muted">
            Every company file, its exact folder on disk, and its password status are shown below.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by name, GSTIN, or folder…"
            aria-label="Search companies"
            className="w-full bg-app border border-line rounded-lg pl-8 pr-3 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="p-6 text-center bg-app border border-dashed border-line rounded-xl text-xs text-fg-muted">
          {q
            ? `No company matches "${query}".`
            : 'No company files found yet. Click "Create New Company" (or press C) to create your first company.'}
        </div>
      ) : (
        <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1" role="listbox" aria-label="Company list">
          {visible.map((comp) => {
            const pathKey = comp.filePath || comp.id;
            const isBusy = openingPath === pathKey;
            const isMissing = comp.exists === false;
            const isBroken = !isMissing && comp.readable === false;
            const canOpen = !isMissing && !isBroken && !isBusy;

            return (
              <div
                key={pathKey}
                role="option"
                aria-selected={false}
                onClick={() => canOpen && onOpen(comp)}
                className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  canOpen
                    ? 'bg-app border-line hover:border-accent cursor-pointer'
                    : 'bg-app border-line/70 opacity-85'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-fg truncate">{comp.name}</span>
                    {comp.hasPassword ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft text-accent border border-line">
                        <Lock className="w-3 h-3" />
                        <span>Password Protected</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface text-fg-muted border border-line">
                        <Unlock className="w-3 h-3" />
                        <span>Open Access</span>
                      </span>
                    )}
                    {isMissing && (
                      <span className="text-[10px] font-mono font-bold text-danger border border-danger px-1.5 py-0.5 rounded">
                        File Missing
                      </span>
                    )}
                    {isBroken && (
                      <span className="text-[10px] font-mono font-bold text-danger border border-danger px-1.5 py-0.5 rounded">
                        Cannot Read
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-fg-secondary font-mono flex flex-wrap gap-x-2">
                    <span>{comp.gstin || 'Unregistered / No GSTIN'}</span>
                    {comp.state && <span>• {comp.state}</span>}
                    {comp.financialYearStart && comp.financialYearEnd && (
                      <span>• FY {comp.financialYearStart.slice(0, 4)}-{comp.financialYearEnd.slice(2, 4)}</span>
                    )}
                  </div>

                  {comp.filePath && (
                    <div className="text-[11px] font-mono text-fg-muted truncate" title={comp.filePath}>
                      File: {comp.filePath}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {canOpen && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onOpen(comp)}
                      className="px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 disabled:opacity-60"
                    >
                      {isBusy ? 'Opening…' : 'Open'}
                    </button>
                  )}
                  {comp.filePath && !isMissing && (
                    <button
                      type="button"
                      onClick={() => onShowInFolder(comp.filePath!)}
                      title="Show company file in Windows Explorer"
                      aria-label={`Show ${comp.name} in folder`}
                      className="p-1.5 rounded-lg bg-surface border border-line hover:border-accent text-fg-secondary hover:text-fg"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {comp.filePath && (
                    <button
                      type="button"
                      onClick={() => onRequestDelete(comp)}
                      title="Delete or remove this company"
                      aria-label={`Delete ${comp.name}`}
                      className="p-1.5 rounded-lg bg-surface border border-line hover:border-danger text-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
