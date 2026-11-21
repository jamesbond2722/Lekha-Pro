import React, { useState, useEffect, useRef } from 'react';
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showViewPrompt, setShowViewPrompt] = useState(false);
  const [viewNameInput, setViewNameInput] = useState('');

  // Global Ctrl+F listener
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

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
    <div className="bg-[#0A192F] border-b border-[#1E3A5F] px-4 py-3 space-y-2">
      {/* Top row: Breadcrumb + Title + Export Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              title="Back (Esc)"
              className="p-1.5 rounded bg-[#112240] hover:bg-[#1E3A5F] text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            {breadcrumb.length > 0 && (
              <div className="text-xs text-slate-400 font-mono mb-0.5">
                {breadcrumb.join(' > ')}
              </div>
            )}
            <h1 className="text-lg font-bold text-slate-100 flex items-center gap-2">
              {title}
            </h1>
          </div>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2">
          {/* Saved Views */}
          {savedViews.length > 0 && (
            <select
              onChange={e => onSelectView && onSelectView(e.target.value)}
              className="bg-[#112240] border border-[#1E3A5F] text-xs text-slate-200 rounded px-2.5 py-1.5 focus:outline-none focus:border-amber-400"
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
              className="p-1.5 bg-[#112240] hover:bg-[#1E3A5F] border border-[#1E3A5F] rounded text-slate-300 hover:text-amber-400"
            >
              <Bookmark className="w-4 h-4" />
            </button>
          )}

          {/* Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1E3A5F] hover:bg-sky-700 text-xs font-semibold rounded text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1 w-36 bg-[#0F2744] border border-[#1E3A5F] rounded shadow-xl z-30 py-1 text-xs text-slate-200">
                {onExportXlsx && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportXlsx(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#1E3A5F] hover:text-amber-300"
                  >
                    Excel (.xml)
                  </button>
                )}
                {onExportCsv && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportCsv(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#1E3A5F] hover:text-amber-300"
                  >
                    CSV (UTF-8)
                  </button>
                )}
                {onExportJson && (
                  <button
                    onClick={() => { setShowExportMenu(false); onExportJson(); }}
                    className="w-full text-left px-3 py-1.5 hover:bg-[#1E3A5F] hover:text-amber-300"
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
              className="p-1.5 bg-[#112240] hover:bg-[#1E3A5F] border border-[#1E3A5F] rounded text-slate-300 hover:text-white"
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
          <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Search or operators (e.g. amt>50000 type:sales party:sharma) [Ctrl+F]"
            className="w-full pl-9 pr-3 py-1.5 bg-[#112240] border border-[#1E3A5F] rounded text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-amber-400 font-mono"
          />
        </div>

        {/* Quick Period Picks */}
        {onDateChange && (
          <div className="flex items-center gap-1.5 text-xs text-slate-300 font-mono">
            <span className="text-slate-400 hidden sm:inline">Period:</span>
            <button
              onClick={() => handlePeriodQuickPick('today')}
              className="px-2 py-1 bg-[#112240] hover:bg-[#1E3A5F] rounded border border-[#1E3A5F]/60"
            >
              Today
            </button>
            <button
              onClick={() => handlePeriodQuickPick('this_month')}
              className="px-2 py-1 bg-[#112240] hover:bg-[#1E3A5F] rounded border border-[#1E3A5F]/60"
            >
              Month
            </button>
            <button
              onClick={() => handlePeriodQuickPick('this_quarter')}
              className="px-2 py-1 bg-[#112240] hover:bg-[#1E3A5F] rounded border border-[#1E3A5F]/60"
            >
              Quarter
            </button>
            <button
              onClick={() => handlePeriodQuickPick('this_fy')}
              className="px-2 py-1 bg-[#112240] hover:bg-[#1E3A5F] rounded border border-[#1E3A5F]/60"
            >
              This FY
            </button>
            <button
              onClick={() => handlePeriodQuickPick('last_fy')}
              className="px-2 py-1 bg-[#112240] hover:bg-[#1E3A5F] rounded border border-[#1E3A5F]/60"
            >
              Last FY
            </button>

            {fromDate && toDate && (
              <span className="text-amber-400/90 ml-2 hidden md:inline">
                {fromDate} to {toDate}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Prompt Modal for Saving View */}
      {showViewPrompt && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0F2744] border border-[#1E3A5F] p-4 rounded-lg w-80 space-y-3 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-100">Save Current View</h3>
            <input
              type="text"
              value={viewNameInput}
              onChange={e => setViewNameInput(e.target.value)}
              placeholder="View name (e.g. Sales > 50k)"
              className="w-full px-3 py-1.5 bg-[#112240] border border-[#1E3A5F] rounded text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              autoFocus
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowViewPrompt(false)}
                className="px-3 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (viewNameInput.trim() && onSaveCurrentView) {
                    onSaveCurrentView(viewNameInput.trim());
                    setShowViewPrompt(false);
                    setViewNameInput('');
                  }
                }}
                className="px-3 py-1 text-xs bg-amber-500 hover:bg-amber-400 font-semibold text-slate-950 rounded"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
