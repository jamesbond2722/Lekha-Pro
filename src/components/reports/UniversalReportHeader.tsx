import React, { useEffect, useState, useRef } from 'react';
import { SaveViewModal } from './SaveViewModal';
import { useShortcut } from '../../shortcuts/useShortcut';
import { useTranslation } from '../../i18n/LanguageContext';
import { triggerCustomExportCapture } from '../../utils/customExportEngine';
import { 
  Search, 
  Calendar, 
  Download, 
  Printer, 
  ArrowLeft, 
  Bookmark, 
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';

export interface UniversalReportHeaderProps {
  title: string;
  breadcrumb?: string[];
  onBack?: () => void;
  fromDate?: string;
  toDate?: string;
  onDateChange?: (from: string, to: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  savedViews?: Array<{ id: string; name: string; is_default: number }>;
  onSelectView?: (viewId: string) => void;
  onSaveCurrentView?: (name: string) => void;
  onExportCsv?: () => void;
  onExportXlsx?: () => void;
  onExportJson?: () => void;
  onPrint?: () => void;
}

export const UniversalReportHeader: React.FC<UniversalReportHeaderProps> = ({
  title,
  breadcrumb = [],
  onBack,
  fromDate,
  toDate,
  onDateChange,
  searchQuery,
  onSearchChange,
  savedViews = [],
  onSelectView,
  onSaveCurrentView,
  onExportCsv,
  onExportXlsx,
  onExportJson,
  onPrint
}) => {
  const { tr } = useTranslation();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showViewPrompt, setShowViewPrompt] = useState(false);
  const [viewNameInput, setViewNameInput] = useState('');

  const handleChooseExport = () => {
    if (!onExportCsv) return;
    setShowExportMenu(false);
    triggerCustomExportCapture({
      reportKey: title,
      title,
      periodLabel: fromDate && toDate ? `${fromDate} to ${toDate}` : undefined,
      filterSummary: searchQuery.trim() ? `Search: "${searchQuery.trim()}"` : undefined,
      onPrint
    }, onExportCsv);
  };

  useEffect(() => {
    if (!onExportCsv) return;
    const onAltE = () => handleChooseExport();
    window.addEventListener('lekhapro_export', onAltE);
    return () => window.removeEventListener('lekhapro_export', onAltE);
  });

  // Ctrl+F focuses this report's search box (registered centrally, allowed while typing)
  useShortcut({
    scope: 'report',
    includeGlobal: false,
    enabled: true,
    handlers: {
      focus_report_search: () => {
        const input = searchInputRef.current;
        if (!input || !input.isConnected) return;
        input.focus();
        input.select();
      }
    }
  });

  const handlePeriodQuickPick = (pick: 'today' | 'this_month' | 'this_quarter' | 'this_fy' | 'last_fy') => {
    if (!onDateChange) return;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    if (pick === 'today') {
      onDateChange(todayStr, todayStr);
      return;
    }

    if (pick === 'this_month') {
      const start = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
      const endMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const end = `${endMonth.getFullYear()}-${pad(endMonth.getMonth() + 1)}-${pad(endMonth.getDate())}`;
      onDateChange(start, end);
      return;
    }

    if (pick === 'this_quarter') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = `${now.getFullYear()}-${pad(qMonth + 1)}-01`;
      const endMonth = new Date(now.getFullYear(), qMonth + 3, 0);
      const end = `${endMonth.getFullYear()}-${pad(endMonth.getMonth() + 1)}-${pad(endMonth.getDate())}`;
      onDateChange(start, end);
      return;
    }

    // Indian Financial Year: April 1 to March 31
    const curYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    if (pick === 'this_fy') {
      onDateChange(`${curYear}-04-01`, `${curYear + 1}-03-31`);
    } else if (pick === 'last_fy') {
      onDateChange(`${curYear - 1}-04-01`, `${curYear}-03-31`);
    }
  };

  return (
    <div className="bg-app border-b border-line px-4 py-3 space-y-2">
      {/* Top row: Breadcrumb + Title + Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              title="Back (Esc)"
              className="p-1.5 rounded bg-surface hover:bg-surface text-fg-muted hover:text-fg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            {breadcrumb.length > 0 && (
              <div className="text-xs text-fg-muted font-mono mb-0.5">
                {breadcrumb.join(' > ')}
              </div>
            )}
            <h1 className="text-lg font-bold text-fg flex items-center gap-2">
              {tr(title)}
            </h1>
          </div>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2">
          {/* Saved Views */}
          {savedViews.length > 0 && (
            <select
              onChange={e => onSelectView && onSelectView(e.target.value)}
              className="bg-surface border border-line text-xs text-fg rounded px-2.5 py-1.5 focus:outline-none focus:border-accent"
            >
              <option value="">Views ({savedViews.length})</option>
              {savedViews.map(v => (
                <option key={v.id} value={v.id}>
                  {v.name} {v.is_default ? '★' : ''}
                </option>
              ))}
            </select>
          )}

          {onSaveCurrentView && (
            <button
              onClick={() => setShowViewPrompt(true)}
              title="Save View"
              className="p-1.5 bg-surface hover:bg-surface border border-line rounded text-fg-muted hover:text-accent"
            >
              <Bookmark className="w-4 h-4" />
            </button>
          )}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-surface hover:bg-accent text-xs font-semibold rounded text-accent-fg transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tr('Export')}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1 w-48 bg-app border border-line rounded shadow-xl z-30 py-1 text-xs text-fg">
                {onExportCsv && (
                  <button onClick={handleChooseExport} className="w-full text-left px-3 py-1.5 font-semibold text-accent hover:bg-surface">
                    Choose Columns (Alt+E)
                  </button>
                )}
                {onExportXlsx && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportXlsx(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-surface hover:text-accent"
                  >
                    Excel (.xlsx)
                  </button>
                )}
                {onExportCsv && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportCsv(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-surface hover:text-accent"
                  >
                    CSV (UTF-8)
                  </button>
                )}
                {onExportJson && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportJson(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-surface hover:text-accent"
                  >
                    JSON
                  </button>
                )}
              </div>
            )}
          </div>

          {onPrint && (
            <button
              onClick={onPrint}
              title="Print (Alt+P)"
              className="p-1.5 bg-surface hover:bg-surface border border-line rounded text-fg-muted hover:text-fg"
            >
              <Printer className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Second row: Search & Period Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Search & Operator input */}
        <div className="relative flex-1 min-w-[260px] max-w-lg">
          <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-fg-muted" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Search or operators (e.g. amt>50000 type:sales party:sharma) [Ctrl+F]"
            className="w-full pl-9 pr-3 py-1.5 bg-surface border border-line rounded text-xs text-fg placeholder-fg-muted focus:outline-none focus:border-accent font-mono"
          />
        </div>

        {/* Quick Period Picks */}
        {onDateChange && (
          <div className="flex items-center gap-1.5 text-xs text-fg-muted font-mono">
            <span className="text-fg-muted hidden sm:inline">{tr('Period:')}</span>
            {(['today', 'this_month', 'this_quarter', 'this_fy', 'last_fy'] as const).map((pick) => {
              const label = pick === 'today' ? 'Today' : pick === 'this_month' ? 'Month' : pick === 'this_quarter' ? 'Quarter' : pick === 'this_fy' ? 'This FY' : 'Last FY';
              return (
                <button key={pick} onClick={() => handlePeriodQuickPick(pick)} className="px-2 py-1 bg-surface hover:bg-surface rounded border border-line/60">
                  {tr(label)}
                </button>
              );
            })}

            {fromDate && toDate && (
              <span className="text-accent/90 ml-2 hidden md:inline">
                {fromDate} to {toDate}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Prompt Modal for Saving View */}
      <SaveViewModal
        isOpen={showViewPrompt}
        onClose={() => setShowViewPrompt(false)}
        onSave={(name) => onSaveCurrentView && onSaveCurrentView(name)}
      />
    </div>
  );
};
