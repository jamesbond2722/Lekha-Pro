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
    <div className="bg-surface border border-line rounded-2xl p-6 shadow-sm relative overflow-hidden">
      {/* Subtle decorative glow */}
      <div className="absolute -right-12 -top-12 w-64 h-64 bg-accent-soft opacity-60 rounded-full blur-3xl pointer-events-none"></div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold bg-accent-soft text-accent border border-line px-2.5 py-0.5 rounded-full">
              Guided Desk
            </span>
            <span className="text-xs bg-surface-subtle text-success border border-line px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
              <span>Active: {activeCompany?.name}</span>
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-bold text-fg mt-2.5 tracking-tight">
            Welcome to LekhaPro
          </h1>

          <p className="text-xs md:text-sm text-fg-secondary mt-1 max-w-xl leading-relaxed">
            Your 100% offline accounting and GST assistant. Click any action below or use keyboard shortcuts to record entries.
          </p>
        </div>

        {/* Privacy & View Mode Toggle */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowFigures(!showFigures)}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              showFigures
                ? 'bg-accent-soft border-accent text-accent'
                : 'bg-surface-subtle border-line text-fg-secondary hover:text-fg'
            }`}
            title="Toggle financial figures on or off"
          >
            {showFigures ? <EyeOff className="w-4 h-4 text-accent" /> : <Eye className="w-4 h-4 text-fg-muted" />}
            <span>{showFigures ? 'Hide Figures' : 'Show Figures'}</span>
          </button>

          <button
            onClick={onOpenShortcuts}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-surface-subtle hover:bg-app border border-line text-xs font-medium text-fg hover:text-accent transition"
            title="Keyboard Shortcuts Cheatsheet"
          >
            <HelpCircle className="w-4 h-4 text-accent" />
            <span>Shortcuts (?)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
