import React from 'react';
import { Building2, FolderOpen, FolderSearch, Plus, Sparkles } from 'lucide-react';
import type { StartTarget } from '../../context/AuthContext';

export interface LoginCompanyOption {
  filePath: string;
  name: string;
  fileName: string;
  financialYearStart?: string | null;
  financialYearEnd?: string | null;
  isDefault?: boolean;
}

interface Props {
  companies: LoginCompanyOption[];
  target: StartTarget | null;
  onSelectTarget: (t: StartTarget) => void;
  onBrowseFile: () => void;
}

export const LoginCompanyPanel: React.FC<Props> = ({
  companies,
  target,
  onSelectTarget,
  onBrowseFile
}) => {
  const activePath = target?.mode === 'company' ? target.filePath : null;

  return (
    <div className="bg-app/50 p-5 border-b md:border-b-0 md:border-r border-line flex flex-col justify-between space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider font-mono text-accent flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            <span>1. Select Company</span>
          </h2>
          <span className="text-[11px] font-mono text-fg-muted">{companies.length} found</span>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1" role="listbox" aria-label="Select company on startup">
          {companies.length === 0 ? (
            <div className="p-3 rounded-lg border border-line bg-surface text-xs text-fg-muted">
              No companies on this PC yet. Sign in to create or open your first company.
            </div>
          ) : (
            companies.map((c) => {
              const selected = activePath === c.filePath;
              const fyLabel =
                c.financialYearStart && c.financialYearEnd
                  ? `FY ${c.financialYearStart.slice(0, 4)}-${c.financialYearEnd.slice(2, 4)}`
                  : c.fileName;
              return (
                <button
                  key={c.filePath}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onSelectTarget({ mode: 'company', filePath: c.filePath, name: c.name })}
                  className={`w-full text-left p-2.5 rounded-lg border transition flex items-start justify-between gap-2 ${
                    selected
                      ? 'bg-surface border-accent ring-1 ring-accent shadow-sm'
                      : 'bg-surface/60 border-line hover:border-accent/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-xs font-bold truncate ${selected ? 'text-accent' : 'text-fg'}`}>
                      {c.name}
                    </div>
                    <div className="text-[11px] font-mono text-fg-muted truncate mt-0.5">
                      {fyLabel}
                    </div>
                  </div>
                  {c.isDefault && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-accent/10 text-accent shrink-0">
                      Last
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="space-y-1.5 pt-3 border-t border-line text-xs">
        <button
          type="button"
          onClick={() => onSelectTarget({ mode: 'create' })}
          className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center gap-2 ${
            target?.mode === 'create'
              ? 'bg-surface border-accent text-accent font-bold'
              : 'bg-surface border-line text-fg hover:border-accent'
          }`}
        >
          <Plus className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>Create New Company (after sign-in)</span>
        </button>

        <button
          type="button"
          onClick={onBrowseFile}
          className="w-full text-left px-3 py-2 rounded-lg border border-line bg-surface hover:border-accent text-fg transition flex items-center gap-2"
        >
          <FolderSearch className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>Browse Another .lekha File…</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTarget({ mode: 'welcome' })}
          className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center gap-2 ${
            target?.mode === 'welcome'
              ? 'bg-surface border-accent text-accent font-bold'
              : 'bg-surface border-line text-fg-muted hover:text-fg hover:border-accent'
          }`}
          title="Open the Start screen instead of opening a company directly"
        >
          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
          <span>Start Screen (Open / Manage All)</span>
          <Sparkles className="w-3 h-3 ml-auto opacity-60" />
        </button>
      </div>
    </div>
  );
};
