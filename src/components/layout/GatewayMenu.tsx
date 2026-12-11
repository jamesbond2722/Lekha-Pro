import React from 'react';
import { useApp } from '../../context/AppContext';
import { KeyboardList } from '../common/KeyboardList';
import { ChevronRight } from 'lucide-react';
import { buildGatewayMenuItems } from './gatewayMenuItems';
import { useFeature } from '../../hooks/useFeature';
import { isViewEnabled } from '../../config/releaseScope';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/types';

const GATEWAY_TITLE_KEYS: Record<string, TranslationKey> = {
  'Create Master': 'navCreateMaster',
  'Alter Masters': 'navAlterMasters',
  'Partners & Capital': 'navPartnersCapital',
  'Vouchers Entry': 'navVouchersEntry',
  'Day Book Register': 'navDayBook',
  'Balance Sheet': 'navBalanceSheet',
  'Profit & Loss A/c': 'navProfitAndLoss',
  'Trial Balance': 'navTrialBalance',
  'Ledger Vouchers': 'navLedgerVouchers',
  'Stock Summary': 'navStockSummary',
  'GST Returns': 'navGstReturns',
  'Outstanding Bills': 'navBillsOutstanding',
  'Banking & BRS': 'navBankingBrs',
  'Tax Center (TDS / IT)': 'navTdsTax',
  'Compliance Due Dates': 'navDueDates',
  'Backup & Restore': 'navBackupRestore',
  'Zip & XML Tools': 'navImportMigration',
  'Zip & XML Import': 'navImportMigration',
  'Import & Migration': 'navImportMigration',
  'Features & Setup': 'navFeatures'
};

const GATEWAY_SECTION_KEYS: Record<string, TranslationKey> = {
  Masters: 'secMasters',
  Transactions: 'secTransactions',
  Reports: 'secReports',
  'Compliance & Utilities': 'secCompliance'
};

/**
 * One clean list (Design D2.1/D2.2): a section heading, the item name with its
 * underlined key letter, and nothing else. The grey description is now the
 * hover tooltip. Only entries that work for this company and its organisation
 * type are shown.
 */
export const GatewayMenu: React.FC = () => {
  const { activeView, setActiveView, openTab, openVoucherModal, openMasterModal, activeCompany } = useApp();
  const { t, language, displayMode } = useTranslation();
  const useLocalizedGateway = language !== 'en' && displayMode !== 'english';

  const isInventoryEnabled = useFeature('inventory');
  const isGstEnabled = useFeature('gst');
  const isStudentFeesEnabled = useFeature('student_fees');
  const { registry } = useEntityRegistry();

  const entityEntry = activeCompany?.entityType ? registry?.[activeCompany.entityType] : undefined;
  // Partner entries appear only for organisation types that keep partner records.
  const showPartnerEntries = entityEntry
    ? entityEntry.partnerRecords === true
    : activeCompany?.entityType === 'PARTNERSHIP' || activeCompany?.entityType === 'LLP';

  const rawMenuItems = buildGatewayMenuItems(
    activeView,
    setActiveView,
    openVoucherModal,
    openMasterModal,
    openTab
  );

  const allMenuItems = rawMenuItems.filter((item) => {
    if (item.view && !isViewEnabled(item.view)) return false;
    if (item.featureFlag === 'inventory' && !isInventoryEnabled) return false;
    if (item.featureFlag === 'gst' && !isGstEnabled) return false;
    if (
      item.featureFlag === 'student_fees' &&
      !isStudentFeesEnabled &&
      activeCompany?.entityType !== 'trust' &&
      activeCompany?.entityType !== 'EDUCATION_TRUST'
    ) {
      return false;
    }
    if (item.partnerOnly && !showPartnerEntries) return false;
    return true;
  });

  return (
    <div className="w-full max-w-md max-h-[calc(100vh-9.5rem)] bg-surface border border-line rounded-xl flex flex-col select-none shadow-sm overflow-hidden">
      <div className="bg-surface-subtle px-4 py-3 border-b border-line flex items-center justify-between shrink-0">
        <h2 className="text-sm font-bold text-fg tracking-tight">{t('gatewayTitle')}</h2>
        <span className="text-[11px] font-medium text-fg-muted bg-surface px-2 py-0.5 rounded-md border border-line">
          {t('gatewaySubtitle')}
        </span>
      </div>

      <div className="p-2.5 flex-1 overflow-y-auto scroll-pt-8 scroll-pb-4 min-h-0">
        <KeyboardList
          items={allMenuItems}
          getKey={(item, idx) => `${item.title}-${item.keyChar}-${idx}`}
          getText={(item) => item.title}
          onEnter={(item) => item.action()}
          renderItem={(item, idx, isSelected) => {
            const Icon = item.icon;
            const isFirstInSection = idx === 0 || allMenuItems[idx - 1].section !== item.section;

            return (
              <div key={`${item.keyChar}-${idx}`}>
                {isFirstInSection && (
                  <div className="mt-3 first:mt-0 mb-1.5 px-2.5 py-1 rounded-md bg-surface-subtle border-l-2 border-accent text-[11px] font-bold uppercase tracking-wider text-accent">
                    {useLocalizedGateway && GATEWAY_SECTION_KEYS[item.section]
                      ? t(GATEWAY_SECTION_KEYS[item.section])
                      : item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={item.action}
                  title={item.desc}
                  data-selected={isSelected ? 'true' : undefined}
                  aria-current={item.active ? 'page' : undefined}
                  className={`w-full group text-left pl-4 pr-3 py-2 rounded-lg transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                      : item.active
                      ? 'border-l-2 border-accent text-fg font-medium hover:bg-surface-subtle'
                      : 'hover:bg-surface-subtle text-fg'
                  }`}
                >
                  <span className="flex items-center space-x-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-accent-fg' : item.active ? 'text-accent' : 'text-fg-muted group-hover:text-accent'
                      }`}
                    />
                    {useLocalizedGateway && GATEWAY_TITLE_KEYS[item.title] ? (
                      <span className="text-xs flex items-center gap-2 leading-tight truncate">
                        <span className={`text-[10px] font-mono px-1 rounded border font-bold ${isSelected ? 'border-accent-fg/40' : 'border-line text-accent bg-surface'}`}>
                          {item.keyChar}
                        </span>
                        <span className="truncate">{t(GATEWAY_TITLE_KEYS[item.title])}</span>
                      </span>
                    ) : (
                      <span className="text-xs block leading-tight truncate">
                        {item.beforeChar && <span>{item.beforeChar}</span>}
                        <u
                          className={`font-bold ${
                            isSelected ? 'text-accent-fg' : 'text-accent'
                          }`}
                        >
                          {item.char}
                        </u>
                        <span>{item.afterChar}</span>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {item.active && !isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                    )}
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                        isSelected ? 'text-accent-fg' : 'text-fg-muted'
                      }`}
                    />
                  </span>
                </button>
              </div>
            );
          }}
        />
      </div>

      <div className="bg-surface-subtle px-3 py-2 border-t border-line text-xs text-fg-muted text-center">
        ↑↓ move · Enter open · type the underlined letter
      </div>
    </div>
  );
};
