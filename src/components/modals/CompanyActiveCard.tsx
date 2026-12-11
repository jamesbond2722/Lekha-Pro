import React from 'react';
import { Edit2, FolderOpen, Lock, LogOut, Trash2 } from 'lucide-react';
import { Company } from '../../types';
import type { RecentCompanyEntry } from '../../context/useDataContext';

interface CompanyActiveCardProps {
  company: Company | null;
  onEdit: () => void;
  onCloseCompany: () => void;
  onShowInFolder?: (filePath: string) => void;
  onRequestDelete?: (company: Company) => void;
}

export const CompanyActiveCard: React.FC<CompanyActiveCardProps> = ({
  company,
  onEdit,
  onCloseCompany,
  onShowInFolder,
  onRequestDelete
}) => (
  <div className="bg-app border-2 border-success rounded-xl p-4 relative">
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
      <div className="flex items-center space-x-2">
        <span className="w-2 h-2 rounded-full bg-success"></span>
        <span className="text-xs font-bold font-mono uppercase text-success">Open now</span>
        {company?.hasPassword && (
          <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-accent-soft text-accent font-semibold">
            <Lock className="w-3 h-3" /> Locked
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {company?.filePath && onShowInFolder && (
          <button
            type="button"
            onClick={() => onShowInFolder(company.filePath!)}
            className="text-xs text-fg-secondary hover:text-accent flex items-center space-x-1"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Show in Folder</span>
          </button>
        )}
        <button
          type="button"
          onClick={onEdit}
          className="text-xs text-accent hover:underline flex items-center space-x-1"
        >
          <Edit2 className="w-3.5 h-3.5" />
          <span>Edit &amp; Password (Alt+E)</span>
        </button>
        <button
          type="button"
          onClick={onCloseCompany}
          className="text-xs text-warning hover:underline flex items-center space-x-1 font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Close Company</span>
        </button>
        {company?.filePath && onRequestDelete && (
          <button
            type="button"
            onClick={() => onRequestDelete(company)}
            className="text-xs text-danger hover:underline flex items-center space-x-1 font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>

    <div className="mt-3 space-y-1">
      <h3 className="text-lg font-bold text-fg">{company?.name}</h3>
      <div className="text-xs text-fg-muted font-mono">
        GSTIN: {company?.gstin || 'Not registered'}
      </div>
      <div className="text-xs text-fg-muted">
        State: {company?.state} {company?.stateCode ? `(${company.stateCode})` : ''}
      </div>
      <div className="text-xs text-fg-muted font-mono">
        Year: {company?.financialYearStart} to {company?.financialYearEnd}
      </div>
      {company?.filePath && (
        <div className="text-[11px] text-fg-muted font-mono break-all pt-0.5">
          File: {company.filePath}
        </div>
      )}
    </div>
  </div>
);

export type UnifiedCompanyOption = Company & { isRecent?: boolean };

function companyKey(filePath?: string | null, id?: string): string {
  return (filePath || id || '').replace(/[\\/]+/g, '/').toLowerCase();
}

/**
 * Merges Recent Companies and Disk Companies into a single deduplicated list so
 * the switcher never renders duplicate company cards, while putting recent files first.
 */
export function buildUnifiedCompanyList(
  companies: Company[],
  recentCompanies: RecentCompanyEntry[],
  activeCompany: Company | null
): UnifiedCompanyOption[] {
  const byKey = new Map<string, UnifiedCompanyOption>();
  const activeKey = companyKey(activeCompany?.filePath, activeCompany?.id);

  for (const c of companies) {
    const key = companyKey(c.filePath, c.id);
    if (!key) continue;
    byKey.set(key, { ...c });
  }

  const ordered: UnifiedCompanyOption[] = [];
  const used = new Set<string>();

  if (activeKey && byKey.has(activeKey)) {
    ordered.push(byKey.get(activeKey)!);
    used.add(activeKey);
  }

  for (const r of recentCompanies) {
    if (r.exists === false) continue;
    const key = companyKey(r.filePath, r.id);
    if (!key || used.has(key)) continue;
    used.add(key);
    const existing = byKey.get(key);
    if (existing) {
      ordered.push({ ...existing, isRecent: true });
    } else {
      ordered.push({
        id: r.id || r.filePath,
        name: r.name,
        gstin: r.gstin || '',
        state: r.state || '',
        stateCode: '',
        financialYearStart: r.financialYearStart || '',
        financialYearEnd: r.financialYearEnd || '',
        booksBeginningFrom: r.financialYearStart || '',
        filePath: r.filePath,
        fileName: r.fileName,
        readable: r.readable,
        hasPassword: r.hasPassword,
        passwordHint: r.passwordHint,
        isRecent: true
      } as UnifiedCompanyOption);
    }
  }

  for (const [key, item] of byKey.entries()) {
    if (!used.has(key)) ordered.push(item);
  }

  return ordered;
}
