import React from 'react';
import { useApp } from '../../context/AppContext';
import { buildFunctionStrip } from './functionStripItems';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/types';
import { triggerReportPrint } from '../../utils/printHelper';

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
  F11: 'keyFeatures',
  F12: 'keyConfigure',
  Esc: 'keyBack'
};

/**
 * The slim function-key strip at the bottom of the window (Design D2.1).
 * Every key is also a button, so the strip works with a mouse and with Tab.
 */
export const FunctionStrip: React.FC = () => {
  const { t } = useTranslation();
  const {
    activeView,
    setActiveView,
    openVoucherModal,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    isVoucherModalOpen,
    voucherModalType,
    handleEscapeBack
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
      openConfigure: () => {
        const f12Views = ['trialBalance', 'balanceSheet', 'pnl', 'ledgerStatement', 'daybook', 'stockSummary', 'billsOutstanding'];
        if (f12Views.includes(activeView)) {
          window.dispatchEvent(new CustomEvent('lekhapro_open_report_f12', { detail: { section: activeView } }));
          return;
        }
        setActiveView('configure');
      },
      goHome: handleEscapeBack,
      toggleDetailed: () => window.dispatchEvent(new CustomEvent('lekhapro_report_detailed')),
      changeView: () => window.dispatchEvent(new CustomEvent('lekhapro_report_change_view')),
      openMultiFilter: () => window.dispatchEvent(new CustomEvent('lekhapro_report_multi_filter')),
      printReport: () => triggerReportPrint(),
      exportReport: () => window.dispatchEvent(new CustomEvent('lekhapro_export'))
    }
  );

  return (
    <nav
      aria-label="Function keys"
      className="print:hidden h-9 shrink-0 bg-surface border-t border-line flex items-stretch overflow-x-auto select-none px-1"
    >
      {items.map((item) => {
        const displayLabel = STRIP_LABEL_KEYS[item.keyLabel] ? t(STRIP_LABEL_KEYS[item.keyLabel]) : item.label;
        return (
        <button
          key={item.keyLabel}
          type="button"
          onClick={item.onClick}
          aria-label={`${item.label} (${item.keyLabel})`}
          className={`flex items-center space-x-1.5 px-2.5 my-1 rounded-md text-xs transition whitespace-nowrap ${
            item.active
              ? 'bg-accent text-accent-fg font-semibold shadow-sm'
              : 'text-fg-secondary hover:bg-surface-subtle hover:text-fg'
          }`}
        >
          <span
            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
              item.active
                ? 'bg-black/15 text-accent-fg'
                : 'bg-app text-accent border border-line'
            }`}
          >
            {item.keyLabel}
          </span>
          <span>{displayLabel}</span>
        </button>
        );
      })}
    </nav>
  );
};
