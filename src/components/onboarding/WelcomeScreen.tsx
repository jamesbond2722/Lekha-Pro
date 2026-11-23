import React, { useEffect, useRef, useState } from 'react';
import { Building2, FolderOpen, ArrowRight, ShieldCheck, CheckCircle2, FolderSearch } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useShortcut } from '../../shortcuts/useShortcut';

/**
 * First screen of a clean installation: exactly two actions, no sample company
 * and no demo data anywhere (KILO_MASTER_PROMPT section 1, decision 1).
 */
export const WelcomeScreen: React.FC = () => {
  const { setIsCompanyModalOpen, isCompanyModalOpen, refreshData } = useApp() as any;
  const [focusedIndex, setFocusedIndex] = useState(0); // 0: Create, 1: Open
  const [openError, setOpenError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const ACTION_COUNT = 2;

  // Put keyboard focus on the Welcome container so arrow keys and Enter work
  // immediately, without the user hunting for a focus target.
  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  const triggerAction = async (index: number) => {
    setOpenError(null);
    if (index === 0) {
      setIsCompanyModalOpen(true);
      return;
    }

    // Open existing company: native file dialog first, then the company panel.
    const db = (window as any).lekhaDb;
    if (db?.browseCompanyFile) {
      const res = await db.browseCompanyFile();
      if (res?.success && res.filePath) {
        const openRes = await db.openCompany(res.filePath);
        if (!openRes?.success) {
          setOpenError(openRes?.error || `Could not open ${res.filePath}.`);
          return;
        }
        await refreshData();
        return;
      }
      if (res?.error) {
        setOpenError(res.error);
        return;
      }
      // Dialog cancelled: fall through to the company list panel.
    }
    setIsCompanyModalOpen(true);
  };

  // Arrow-key navigation is attached to the Welcome container itself, not the
  // whole window, so it stops the moment a dialog or form field has focus.
  const handleContainerKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isCompanyModalOpen) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % ACTION_COUNT);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev - 1 + ACTION_COUNT) % ACTION_COUNT);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      triggerAction(focusedIndex);
    }
  };

  // C / O letters come from the central shortcut registry, so they are blocked
  // automatically while typing or while the company dialog is open.
  useShortcut({
    scope: 'welcome',
    includeGlobal: false,
    enabled: !isCompanyModalOpen,
    handlers: {
      welcome_create_company: () => triggerAction(0),
      welcome_open_company: () => triggerAction(1)
    }
  });

  return (
    <div
      className="min-h-screen w-full bg-[#081526] text-slate-100 flex flex-col justify-between p-8 font-sans"
      tabIndex={0}
      ref={rootRef}
      onKeyDown={handleContainerKeyDown}
    >
      {/* Header */}
      <div className="max-w-4xl mx-auto w-full pt-6 text-center space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 bg-amber-400/10 border border-amber-400/30 rounded-full text-amber-300 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          <span>100% Offline Desktop Accounting • Indian Business Ready</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-white">
          Welcome to LekhaPro
        </h1>
        <p className="text-base text-slate-300 max-w-xl mx-auto">
          Double-entry bookkeeping, GST returns, ICAI financial statements, and Tally-speed keyboard entry.
        </p>
      </div>

      {/* Two actions: create or open. Nothing else. */}
      <div className="max-w-3xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-6 my-8">
        <button
          onClick={() => triggerAction(0)}
          className={`flex flex-col text-left p-6 rounded-xl border transition-all duration-200 outline-none ${
            focusedIndex === 0
              ? 'bg-[#132d4e] border-amber-400 scale-[1.02]'
              : 'bg-[#0f233d] border-slate-700 hover:border-slate-500'
          }`}
        >
          <div className="p-3 bg-amber-500/20 text-amber-300 rounded-lg w-fit mb-4">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="text-lg font-bold text-white mb-1 flex items-center justify-between">
            <span>Create New Company</span>
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">[C]</span>
          </div>
          <p className="text-sm text-slate-300 mb-6 flex-1">
            Set up a fresh business with the ICAI 28-group chart of accounts, GST details and entity type.
          </p>
          <div className="text-xs font-semibold text-amber-400 flex items-center space-x-1">
            <span>Start setup wizard</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        <button
          onClick={() => triggerAction(1)}
          className={`flex flex-col text-left p-6 rounded-xl border transition-all duration-200 outline-none ${
            focusedIndex === 1
              ? 'bg-[#132d4e] border-amber-400 scale-[1.02]'
              : 'bg-[#0f233d] border-slate-700 hover:border-slate-500'
          }`}
        >
          <div className="p-3 bg-sky-500/20 text-sky-300 rounded-lg w-fit mb-4">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="text-lg font-bold text-white mb-1 flex items-center justify-between">
            <span>Open Existing Company</span>
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">[O]</span>
          </div>
          <p className="text-sm text-slate-300 mb-6 flex-1">
            Open a .lekha company file from this computer, or switch between companies you already have.
          </p>
          <div className="text-xs font-semibold text-sky-400 flex items-center space-x-1">
            <FolderSearch className="w-4 h-4" />
            <span>Browse company files</span>
          </div>
        </button>
      </div>

      {openError && (
        <div className="max-w-md mx-auto w-full p-3 bg-red-950/80 border border-red-500 rounded text-red-200 text-xs text-center" role="alert">
          {openError}
        </div>
      )}

      {/* Footer navigation notes */}
      <div className="max-w-4xl mx-auto w-full text-center text-xs text-slate-400 py-4 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Keyboard: Arrow keys to move, Enter to select, or press C / O</span>
        </div>
        <div className="text-slate-500">
          LekhaPro Desktop v1.0.0
        </div>
      </div>
    </div>
  );
};
