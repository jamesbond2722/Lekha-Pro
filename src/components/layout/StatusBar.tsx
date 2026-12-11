import React, { useEffect, useState } from 'react';
import { BookOpen, Calculator, CircleCheck, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { useTranslation } from '../../i18n/LanguageContext';
import { BackupSafetyLight } from './BackupSafetyLight';
import { proposalService, PROPOSAL_CHANGED_EVENT } from '../../services/proposalService';

/**
 * Compact desktop status bar at the bottom of the main window.
 * Displays offline badge, company file, FY, Data Safety backup light,
 * active screen, entry mode, user role, and F1 Help / Glossary access.
 */
export const StatusBar: React.FC = () => {
  const {
    activeCompany,
    activeTab,
    currentDate,
    isVisualMode,
    setIsShortcutsModalOpen,
    setIsGlossaryModalOpen,
    isCalculatorOpen,
    setIsCalculatorOpen,
    openTab,
  } = useApp();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [pendingProposals, setPendingProposals] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void proposalService.countPending().then((c) => {
        if (active) setPendingProposals(c);
      });
    };
    refresh();
    window.addEventListener(PROPOSAL_CHANGED_EVENT, refresh);
    return () => {
      active = false;
      window.removeEventListener(PROPOSAL_CHANGED_EVENT, refresh);
    };
  }, [activeCompany?.filePath]);

  const fileLabel = activeCompany?.fileName || activeCompany?.name || 'Local company';
  const screenLabel = activeTab?.title === 'Home' || !activeTab?.title ? t('navHome') : activeTab.title;
  const modeLabel = isVisualMode ? t('visualMode') : t('keyboardMode');
  const userLabel = user ? `${user.displayName} (${user.role})` : 'Local Owner';

  return (
    <footer
      role="status"
      aria-label="Application status bar"
      className="print:hidden h-8 bg-app border-t border-line text-fg-muted text-xs px-3 flex items-center justify-between gap-2 shrink-0 select-none overflow-hidden"
    >
      <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
        <span className="inline-flex items-center space-x-1.5 text-success shrink-0">
          <CircleCheck className="w-3 h-3" />
          <span>{t('statusOffline')}</span>
        </span>
        <span className="text-line">|</span>
        <span className="truncate max-w-[160px] lg:max-w-[240px] text-fg" title={activeCompany?.filePath || fileLabel}>
          {fileLabel}
        </span>
        <span className="text-line hidden sm:inline">|</span>
        <span className="hidden sm:inline shrink-0">
          FY {getFinancialYearCode(currentDate)}
        </span>
        <span className="text-line hidden md:inline">|</span>
        <span className="hidden md:inline shrink-0">
          <BackupSafetyLight
            companyFilePath={activeCompany?.filePath}
            companyName={activeCompany?.name}
            onOpenBackupScreen={() => openTab?.('backupRestore', 'Backup & Restore')}
          />
        </span>
      </div>

      <div className="flex items-center space-x-3 shrink-0">
        {pendingProposals > 0 && (
          <button
            type="button"
            onClick={() => openTab?.('proposedEntries', 'Proposed Entries')}
            className="px-2 py-0.5 rounded bg-accent-soft text-accent font-semibold hover:underline"
            title="Review pending proposed entries"
          >
            {pendingProposals} proposed
          </button>
        )}
        <span className="hidden md:inline">{t('statusScreen')}: {screenLabel}</span>
        <span className="text-line hidden md:inline">|</span>
        <span className="hidden sm:inline">{t('statusMode')}: {modeLabel}</span>
        <span className="text-line hidden sm:inline">|</span>
        <span className="hidden lg:inline">{userLabel}</span>
        <button
          type="button"
          onClick={() => setIsCalculatorOpen?.(!isCalculatorOpen)}
          className="inline-flex items-center space-x-1 text-fg-muted hover:text-fg transition"
          title="Open Smart Calculator (Ctrl+N)"
        >
          <Calculator className="w-3 h-3" />
          <span className="hidden sm:inline">{t('statusCalc')}</span>
        </button>
        <button
          type="button"
          onClick={() => setIsGlossaryModalOpen(true)}
          className="inline-flex items-center space-x-1 text-fg-muted hover:text-fg transition"
          title="Open plain-English accounting glossary"
        >
          <BookOpen className="w-3 h-3" />
          <span className="hidden sm:inline">{t('statusGlossary')}</span>
        </button>
        <button
          type="button"
          onClick={() => setIsShortcutsModalOpen(true)}
          className="inline-flex items-center space-x-1 text-accent hover:underline font-bold"
          title="Open keyboard shortcuts help (F1)"
        >
          <HelpCircle className="w-3 h-3" />
          <span>{t('statusHelp')}</span>
        </button>
      </div>
    </footer>
  );
};
