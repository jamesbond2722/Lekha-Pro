import React from 'react';
import { BookOpen, Calculator, CircleCheck, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getFinancialYearCode } from '../../utils/voucherNumberHelper';
import { buildFunctionStrip } from './functionStripItems';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/types';
import { BackupSafetyLight } from './BackupSafetyLight';

const STRIP_LABEL_KEYS: Record<string, TranslationKey> = {
  F2: 'keyDate',
  'Ctrl+F2': 'keyPeriod',
  F3: 'keyCompany',
  F4: 'keyContra',
  F5: 'keyPayment',
  F6: 'keyReceipt',
  F7: 'keyJournal',
  F8: 'keySales',
  F9: 'keyPurchase',
  'Alt+F5': 'keyDebitNote',
  'Alt+F6': 'keyCreditNote',
  'Ctrl+A': 'keySave',
  F11: 'keyFeatures',
  F12: 'keyConfigure',
  Esc: 'keyBack'
};

/**
 * Unified single bottom bar combining contextual F-key shortcuts,
 * offline status, company FY, Calculator, Glossary, and F1 Help.
 */
export const WorkspaceFooter: React.FC = () => {
  const { t } = useTranslation();
  const {
    activeCompany,
    activeView,
    setActiveView,
    openVoucherModal,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    isVoucherModalOpen,
    voucherModalType,
    handleEscapeBack,
    currentDate,
    isCalculatorOpen,
    setIsCalculatorOpen,
    setIsGlossaryModalOpen,
    setIsShortcutsModalOpen,
    openTab
  } = useApp();

  const items = buildFunctionStrip(
    {
      activeView,
      isVoucherOpen: isVoucherModalOpen,
      voucherType: voucherModalType
    },
    {
      openDate: () => setIsDateModalOpen(true),
      openPeriod: () => setIsPeriodModalOpen(true),
      openCompany: () => setIsCompanyModalOpen(true),
      openVoucher: (type) => openVoucherModal(type as any),
      openFeatures: () => setActiveView('features'),
      openConfigure: () => setActiveView('configure'),
      goHome: handleEscapeBack
    }
  );

  const fileLabel = activeCompany?.fileName || activeCompany?.name || 'Local company';

  return (
    <footer
      role="contentinfo"
      aria-label="Workspace shortcuts and status"
      className="print:hidden h-9 shrink-0 bg-surface border-t border-line px-3 flex items-center justify-between gap-2 text-xs select-none"
    >
      {/* Left: Offline SQLite & Active File */}
      <div className="hidden md:flex items-center gap-2 text-fg-muted shrink-0 min-w-0 max-w-[310px] overflow-hidden">
        <span className="inline-flex items-center gap-1 text-success shrink-0">
          <CircleCheck className="w-3 h-3" />
          <span className="hidden xl:inline">{t('statusOffline')}</span>
        </span>
        <span className="text-line">|</span>
        <span className="truncate max-w-[100px] text-fg font-medium" title={activeCompany?.filePath || fileLabel}>
          {fileLabel}
        </span>
        <span className="hidden xl:inline shrink-0 tabular-nums">
          · FY {getFinancialYearCode(currentDate)}
        </span>
        <span className="text-line hidden lg:inline">|</span>
        <span className="hidden lg:inline shrink-0">
          <BackupSafetyLight
            companyFilePath={activeCompany?.filePath}
            onOpenBackupScreen={() => openTab ? openTab('backupRestore', 'Backup & Restore') : setActiveView('backupRestore')}
          />
        </span>
      </div>

      {/* Center: Contextual Function Keys */}
      <nav aria-label="Function keys" className="flex items-center gap-0.5 overflow-x-auto min-w-0">
        {items.map((item) => {
          const displayLabel = STRIP_LABEL_KEYS[item.keyLabel] ? t(STRIP_LABEL_KEYS[item.keyLabel]) : item.label;
          return (
            <button
              key={item.keyLabel}
              type="button"
              onClick={item.onClick}
              aria-label={`${item.label} (${item.keyLabel})`}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs transition whitespace-nowrap ${
                item.active
                  ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                  : 'text-fg-secondary hover:bg-surface-subtle hover:text-fg'
              }`}
            >
              <span
                className={`text-[10px] font-semibold px-1 py-0.5 rounded ${
                  item.active ? 'bg-black/15 text-accent-fg' : 'bg-app text-accent border border-line'
                }`}
              >
                {item.keyLabel}
              </span>
              <span className="hidden xl:inline">{displayLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: Calculator, Glossary & F1 Help */}
      <div className="flex items-center gap-2.5 shrink-0 text-fg-muted">
        <button
          type="button"
          onClick={() => setIsCalculatorOpen?.(!isCalculatorOpen)}
          className="inline-flex items-center gap-1 hover:text-fg transition"
          title="Open Smart Calculator (Ctrl+N)"
        >
          <Calculator className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t('statusCalc')}</span>
        </button>
        <button
          type="button"
          onClick={() => setIsGlossaryModalOpen(true)}
          className="inline-flex items-center gap-1 hover:text-fg transition"
          title="Open plain-English accounting glossary"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t('statusGlossary')}</span>
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('lekhapro_open_help_center'))}
          className="inline-flex items-center gap-1 text-accent hover:underline font-semibold"
          title="Open context-aware Help Center (F1) · Shortcuts (Ctrl+/)"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>{t('statusHelp')}</span>
        </button>
      </div>
    </footer>
  );
};
