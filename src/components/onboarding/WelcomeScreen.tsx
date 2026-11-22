import React, { useState, useEffect } from 'react';
import { Building2, FolderOpen, Sparkles, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLekhaDb } from '../../services/storage';

export const WelcomeScreen: React.FC = () => {
  const { setIsCompanyModalOpen, refreshData } = useApp() as any;
  const [loadingSample, setLoadingSample] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0); // 0: Create, 1: Open, 2: Sample
  const [sampleError, setSampleError] = useState<string | null>(null);

  // Keyboard navigation across the 3 main actions
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % 3);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + 3) % 3);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        triggerAction(focusedIndex);
      } else if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        triggerAction(0);
      } else if (e.key.toLowerCase() === 'o' && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        triggerAction(1);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        triggerAction(2);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusedIndex, loadingSample]);

  const triggerAction = async (index: number) => {
    if (index === 0) {
      // Create Company - Opens creation wizard
      setIsCompanyModalOpen(true);
    } else if (index === 1) {
      // Open Existing - Native browse dialog or modal list
      try {
        const db = getLekhaDb();
        if (db && db.browseCompanyFile) {
          const res = await db.browseCompanyFile();
          if (res?.success && res.filePath) {
            await db.openCompany(res.filePath);
            await refreshData();
            return;
          }
        }
      } catch {}
      setIsCompanyModalOpen(true);
    } else if (index === 2) {
      // Load 50-voucher sample company
      handleLoadSample();
    }
  };

  const handleLoadSample = async () => {
    try {
      setLoadingSample(true);
      setSampleError(null);
      const db = getLekhaDb();
      if (!db || !db.createSampleCompany) {
        throw new Error('Database IPC handler is not available.');
      }
      const res = await db.createSampleCompany();
      if (res && res.success) {
        await refreshData();
      } else {
        setSampleError(res?.error || 'Failed to seed sample company');
      }
    } catch (err: any) {
      setSampleError(err.message || String(err));
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#081526] text-slate-100 flex flex-col justify-between p-8 font-sans select-none">
      {/* Header */}
      <div className="max-w-4xl mx-auto w-full pt-6 text-center space-y-3">
        <div className="inline-flex items-center space-x-2 px-3 py-1 bg-amber-400/10 border border-amber-400/30 rounded-full text-amber-300 text-xs font-semibold tracking-wide">
          <ShieldCheck className="w-4 h-4 text-amber-400" />
          <span>100% Offline Desktop Accounting • Indian Business Ready</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
          Welcome to LekhaPro
        </h1>
        <p className="text-base text-slate-300 max-w-xl mx-auto">
          Double-entry bookkeeping, GST returns, ICAI financial statements, and Tally-speed keyboard entry.
        </p>
      </div>

      {/* Main 3 Action Cards */}
      <div className="max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-3 gap-6 my-8">
        {/* 1. Create My Company */}
        <button
          onClick={() => triggerAction(0)}
          className={`flex flex-col text-left p-6 rounded-xl border transition-all duration-200 outline-none ${
            focusedIndex === 0
              ? 'bg-[#132d4e] border-amber-400 shadow-lg shadow-amber-400/10 scale-[1.02]'
              : 'bg-[#0f233d] border-slate-700 hover:border-slate-500'
          }`}
        >
          <div className="p-3 bg-amber-500/20 text-amber-300 rounded-lg w-fit mb-4">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="text-lg font-bold text-white mb-1 flex items-center justify-between">
            <span>Create My Company</span>
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">[C]</span>
          </div>
          <p className="text-sm text-slate-300 mb-6 flex-1">
            Setup a fresh business with the official ICAI 28-group chart of accounts, GST, and entity type.
          </p>
          <div className="text-xs font-semibold text-amber-400 flex items-center space-x-1">
            <span>Start setup wizard</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        {/* 2. Open Existing Company */}
        <button
          onClick={() => triggerAction(1)}
          className={`flex flex-col text-left p-6 rounded-xl border transition-all duration-200 outline-none ${
            focusedIndex === 1
              ? 'bg-[#132d4e] border-amber-400 shadow-lg shadow-amber-400/10 scale-[1.02]'
              : 'bg-[#0f233d] border-slate-700 hover:border-slate-500'
          }`}
        >
          <div className="p-3 bg-blue-500/20 text-blue-300 rounded-lg w-fit mb-4">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="text-lg font-bold text-white mb-1 flex items-center justify-between">
            <span>Open Existing Company</span>
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">[O]</span>
          </div>
          <p className="text-sm text-slate-300 mb-6 flex-1">
            Open an existing .lekha company file from your computer or switch between companies.
          </p>
          <div className="text-xs font-semibold text-blue-400 flex items-center space-x-1">
            <span>Browse files</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>

        {/* 3. Load Sample Company */}
        <button
          disabled={loadingSample}
          onClick={() => triggerAction(2)}
          className={`flex flex-col text-left p-6 rounded-xl border transition-all duration-200 outline-none ${
            focusedIndex === 2
              ? 'bg-[#132d4e] border-amber-400 shadow-lg shadow-amber-400/10 scale-[1.02]'
              : 'bg-[#0f233d] border-slate-700 hover:border-slate-500'
          } ${loadingSample ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          <div className="p-3 bg-emerald-500/20 text-emerald-300 rounded-lg w-fit mb-4">
            <Sparkles className="w-6 h-6" />
          </div>
          <div className="text-lg font-bold text-white mb-1 flex items-center justify-between">
            <span>Load Sample Company</span>
            <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded font-mono">[S]</span>
          </div>
          <p className="text-sm text-slate-300 mb-6 flex-1">
            Explore 50 realistic vouchers: GST sales & purchases, receipts, bank entries, and live P&L.
          </p>
          <div className="text-xs font-semibold text-emerald-400 flex items-center space-x-1">
            <span>{loadingSample ? 'Generating 50 Vouchers...' : 'Load 50 Demo Vouchers'}</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Error message if sample load failed */}
      {sampleError && (
        <div className="max-w-md mx-auto w-full p-3 bg-red-950/80 border border-red-500 rounded text-red-200 text-xs text-center">
          {sampleError}
        </div>
      )}

      {/* Footer Navigation Notes */}
      <div className="max-w-4xl mx-auto w-full text-center text-xs text-slate-400 py-4 border-t border-slate-800/80 flex flex-col md:flex-row items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Keyboard: Use Arrow keys to navigate, Enter to select, or press C / O / S</span>
        </div>
        <div className="text-slate-500">
          LekhaPro Desktop v1.0.0
        </div>
      </div>
    </div>
  );
};
