import React from 'react';
import { Company } from '../../types';
import { Eye, EyeOff, HelpCircle } from 'lucide-react';

interface DashboardHeroProps {
  activeCompany: Company | null;
  showFigures: boolean;
  setShowFigures: (show: boolean) => void;
  onOpenShortcuts: () => void;
}

export const DashboardHero: React.FC<DashboardHeroProps> = ({
  activeCompany,
  showFigures,
  setShowFigures,
  onOpenShortcuts
}) => {
  return (
    <div className="bg-gradient-to-r from-[#112744] via-[#153457] to-[#0E223B] border border-[#23456C] rounded-2xl p-6 shadow-xl relative overflow-hidden">
      {/* Subtle decorative glow */}
      <div className="absolute -right-12 -top-12 w-64 h-64 bg-amber-400/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] uppercase font-mono font-extrabold tracking-wider bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded">
              SIMPLIFIED DESK
            </span>
            <span className="text-xs bg-[#107C41] text-emerald-100 font-mono px-2 py-0.5 rounded font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse"></span>
              <span>Active: {activeCompany?.name}</span>
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-black text-white mt-2 tracking-tight">
            Welcome to LekhaPro
          </h1>

          <p className="text-xs md:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
            Your 100% offline accounting and GST assistant. Click any action below or use Tally keyboard shortcuts to record entries.
          </p>
        </div>

        {/* Privacy & View Mode Toggle */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowFigures(!showFigures)}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition shadow-sm ${
              showFigures 
                ? 'bg-amber-950/70 border-amber-600 text-amber-300' 
                : 'bg-[#142C48] border-[#2C4F76] text-slate-300 hover:text-white'
            }`}
            title="Toggle financial figures on or off"
          >
            {showFigures ? <EyeOff className="w-4 h-4 text-amber-400" /> : <Eye className="w-4 h-4 text-slate-400" />}
            <span>{showFigures ? 'Hide Figures' : 'Show Figures'}</span>
          </button>

          <button
            onClick={onOpenShortcuts}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#142C48] hover:bg-[#1C3E60] border border-[#2C4F76] text-xs text-amber-300 transition"
            title="Keyboard Shortcuts Cheatsheet"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Shortcuts (?)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
