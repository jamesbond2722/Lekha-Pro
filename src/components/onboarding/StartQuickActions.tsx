import React from 'react';
import { ArrowLeftRight, ArrowRight, Building2, FolderOpen, FolderSearch } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

interface StartQuickActionsProps {
  focusedIndex: number;
  onTrigger: (index: number) => void;
}

export const StartQuickActions: React.FC<StartQuickActionsProps> = ({ focusedIndex, onTrigger }) => {
  const { tr } = useTranslation();
  return (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    <button
      type="button"
      onClick={() => onTrigger(0)}
      className={`flex flex-col text-left p-5 rounded-2xl border shadow-sm hover:shadow-md transition-all outline-none ${
        focusedIndex === 0
          ? 'bg-surface border-accent ring-2 ring-[var(--focus-ring)]'
          : 'bg-surface border-line hover:border-accent'
      }`}
    >
      <div className="p-2.5 bg-accent-soft text-accent rounded-xl w-fit mb-3">
        <Building2 className="w-5 h-5" />
      </div>
      <div className="text-base font-bold text-fg mb-1 flex items-center justify-between w-full gap-2">
        <span>{tr('Create New Company')}</span>
        <kbd className="text-xs px-2 py-0.5 bg-surface-subtle border border-line text-fg-secondary rounded-md font-semibold shrink-0">C</kbd>
      </div>
      <p className="text-xs text-fg-secondary mb-3 flex-1 leading-relaxed">
        {tr('Set up a new company in 2 fast steps with custom save folder, password lock, and optional data import.')}
      </p>
      <div className="text-xs font-semibold text-accent flex items-center space-x-1">
        <span>{tr('Start setup')}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </div>
    </button>

    <button
      type="button"
      onClick={() => onTrigger(1)}
      className={`flex flex-col text-left p-5 rounded-2xl border shadow-sm hover:shadow-md transition-all outline-none ${
        focusedIndex === 1
          ? 'bg-surface border-accent ring-2 ring-[var(--focus-ring)]'
          : 'bg-surface border-line hover:border-accent'
      }`}
    >
      <div className="p-2.5 bg-accent-soft text-accent rounded-xl w-fit mb-3">
        <ArrowLeftRight className="w-5 h-5" />
      </div>
      <div className="text-base font-bold text-fg mb-1 flex items-center justify-between w-full gap-2">
        <span>{tr('Import from Other Software')}</span>
        <kbd className="text-xs px-2 py-0.5 bg-surface-subtle border border-line text-fg-secondary rounded-md font-semibold shrink-0">I</kbd>
      </div>
      <p className="text-xs text-fg-secondary mb-3 flex-1 leading-relaxed">
        {tr('Bring books from Excel (.xlsx / .csv), Zoho Books, Vyapar, Busy, Marg, Live Port 9000, or XML backups.')}
      </p>
      <div className="text-xs font-semibold text-accent flex items-center space-x-1">
        <span>{tr('Import & create books')}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </div>
    </button>

    <button
      type="button"
      onClick={() => onTrigger(2)}
      className={`flex flex-col text-left p-5 rounded-2xl border shadow-sm hover:shadow-md transition-all outline-none ${
        focusedIndex === 2
          ? 'bg-surface border-accent ring-2 ring-[var(--focus-ring)]'
          : 'bg-surface border-line hover:border-accent'
      }`}
    >
      <div className="p-2.5 bg-accent text-accent-fg rounded-xl w-fit mb-3 shadow-sm">
        <FolderOpen className="w-5 h-5" />
      </div>
      <div className="text-base font-bold text-fg mb-1 flex items-center justify-between w-full gap-2">
        <span>{tr('Open .lekha File')}</span>
        <kbd className="text-xs px-2 py-0.5 bg-surface-subtle border border-line text-fg-secondary rounded-md font-semibold shrink-0">O</kbd>
      </div>
      <p className="text-xs text-fg-secondary mb-3 flex-1 leading-relaxed">
        {tr('Browse any folder on your computer, external drive, or USB to open an existing .lekha company file.')}
      </p>
      <div className="text-xs font-semibold text-accent flex items-center space-x-1">
        <FolderSearch className="w-3.5 h-3.5" />
        <span>{tr('Browse computer files')}</span>
      </div>
    </button>
  </div>
  );
};
