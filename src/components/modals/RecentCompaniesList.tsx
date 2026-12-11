import React from 'react';
import { Clock } from 'lucide-react';
import { RecentCompanyEntry } from '../../context/useDataContext';

interface RecentCompaniesListProps {
  companies: RecentCompanyEntry[];
  activeFilePath?: string | null;
  openingKey?: string | null;
  onOpen: (entry: RecentCompanyEntry) => void;
}

/**
 * Shared last-15 recent companies list used on both the Welcome screen and
 * the F3 Company switcher so any recently opened file can be reopened cleanly.
 */
export const RecentCompaniesList: React.FC<RecentCompaniesListProps> = ({
  companies,
  activeFilePath,
  openingKey,
  onOpen
}) => {
  if (!companies || companies.length === 0) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold uppercase text-fg-muted font-mono flex items-center space-x-1.5">
          <Clock className="w-3.5 h-3.5 text-accent" />
          <span>Recent Companies ({companies.length})</span>
        </span>
      </div>

      <div className="space-y-2">
        {companies.map((entry) => {
          const isOpen = Boolean(activeFilePath && entry.filePath === activeFilePath);
          const isBusy = openingKey === entry.filePath || openingKey === entry.id;
          const canOpen = !isOpen && entry.exists && entry.readable && !isBusy;
          return (
            <div
              key={entry.filePath}
              role={canOpen ? 'button' : undefined}
              tabIndex={canOpen ? 0 : undefined}
              onClick={() => {
                if (canOpen) onOpen(entry);
              }}
              onKeyDown={(e) => {
                if (canOpen && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onOpen(entry);
                }
              }}
              className={`p-3 rounded-lg border flex items-center justify-between gap-3 transition ${
                isOpen
                  ? 'bg-surface border-success'
                  : canOpen
                    ? 'bg-app border-line hover:border-accent cursor-pointer'
                    : 'bg-app border-line opacity-80'
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-fg truncate">{entry.name}</div>
                <div className="text-xs text-fg-muted font-mono truncate">
                  {entry.gstin || 'Not registered'} • {entry.fileName}
                </div>
                {entry.financialYearStart && entry.financialYearEnd && (
                  <div className="text-xs text-fg-muted font-mono">
                    {entry.financialYearStart} to {entry.financialYearEnd}
                  </div>
                )}
              </div>

              {isOpen ? (
                <span className="text-xs font-mono font-bold text-success border border-success px-2 py-0.5 rounded shrink-0">
                  Open
                </span>
              ) : !entry.exists ? (
                <span
                  className="text-xs font-mono font-bold text-danger border border-danger px-2 py-0.5 rounded shrink-0"
                  title="The company file was moved, renamed or deleted."
                >
                  Missing
                </span>
              ) : !entry.readable ? (
                <span
                  className="text-xs font-mono font-bold text-danger border border-danger px-2 py-0.5 rounded shrink-0"
                  title="This file could not be read. It may be damaged or not a LekhaPro file."
                >
                  Cannot read
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(entry);
                  }}
                  className="text-xs px-3 py-1 rounded bg-surface hover:bg-app text-fg border border-line disabled:opacity-60 shrink-0"
                >
                  {isBusy ? 'Opening…' : 'Open'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
