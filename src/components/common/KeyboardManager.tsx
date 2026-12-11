import React, { useMemo, useSyncExternalStore } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useShortcut } from '../../shortcuts/useShortcut';
import { hasOpenModal, subscribeModalStack } from '../../shortcuts/modalStack';
import {
  loadAppearanceSettings,
  saveTextSizeSetting,
  stepTextSize
} from '../../services/appSettingsService';
import { triggerReportPrint } from '../../utils/printHelper';
import { isReportView } from '../../shortcuts/reportViewScopes';
import { buildGatewayShortcutHandlers } from '../layout/gatewayHotkeySpecs';

export const KeyboardManager: React.FC = () => {
  const {
    openVoucherModal,
    setIsGoToModalOpen,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    activeView,
    setActiveView,
    openTab,
    isMasterModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome,
    isVisualMode,
    setIsVisualMode,
    pluginSettings,
    updatePluginSettings,
    setIsExitConfirmOpen,
    isCalculatorOpen,
    setIsCalculatorOpen,
    setLastCalcTargetInput,
    handleEscapeBack,
    voucherDraft
  } = useApp();

  const { lock } = useAuth();
  const anyModalOpen = useSyncExternalStore(subscribeModalStack, hasOpenModal, () => false);

  const handlers = useMemo(() => ({
    // Tab shortcuts
    tab_next: () => nextTab(),
    tab_prev: () => previousTab(),
    tab_close: () => closeActiveTab(),
    tab_home: () => jumpToHome(),
    tab_jump_1_9: (e: KeyboardEvent) => {
      const tabIdx = parseInt(e.key, 10) - 1;
      jumpToTabIndex(tabIdx);
    },

    // Function ribbon / Help (F1 = Context Help Center, Ctrl+/ = Shortcuts overlay)
    open_help_center: () => window.dispatchEvent(new CustomEvent('lekhapro_open_help_center', { detail: { screenId: activeView } })),
    show_shortcuts: () => setIsShortcutsModalOpen(!isShortcutsModalOpen),
    show_help: () => setIsShortcutsModalOpen(!isShortcutsModalOpen),
    change_date: () => setIsDateModalOpen(true),
    change_period: () => setIsPeriodModalOpen(true),
    select_company: () => setIsCompanyModalOpen(true),
    open_contra: () =>
      isReportView(activeView)
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_group_mode'))
        : openVoucherModal('Contra'),
    open_payment: () =>
      isReportView(activeView)
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_ledger_mode'))
        : openVoucherModal('Payment'),
    open_receipt: () =>
      isReportView(activeView)
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_monthly_mode'))
        : openVoucherModal('Receipt'),
    open_journal: () =>
      activeView === 'stockSummary'
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_show_profit'))
        : openVoucherModal('Journal'),
    open_sales: () =>
      activeView === 'stockSummary'
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_valuation_mode'))
        : openVoucherModal('Sales'),
    open_purchase: () => openVoucherModal('Purchase'),
    open_debit_note: () =>
      isReportView(activeView)
        ? window.dispatchEvent(new CustomEvent('lekhapro_report_detailed'))
        : openVoucherModal('Debit Note'),
    open_credit_note: () => openVoucherModal('Credit Note'),
    open_features: () => setActiveView('features'),
    open_einvoice_center: () => (openTab ? openTab('einvoiceCenter', 'e-Invoice Center') : setActiveView('einvoiceCenter')),
      open_eway_center: () => (openTab ? openTab('ewayCenter', 'E-Way Bill Center') : setActiveView('ewayCenter')),
      open_party_item_analysis: () => (openTab ? openTab('partyItemAnalysis', 'Party-Item Analysis') : setActiveView('partyItemAnalysis')),
      open_movement_analysis: () => (openTab ? openTab('movementAnalysis', 'Movement Analysis') : setActiveView('movementAnalysis')),
    configure: () => {
      const f12ReportViews = ['trialBalance', 'balanceSheet', 'pnl', 'ledgerStatement', 'daybook', 'stockSummary', 'billsOutstanding'] as const;
      if ((f12ReportViews as readonly string[]).includes(activeView)) {
        window.dispatchEvent(new CustomEvent('lekhapro_open_report_f12', { detail: { section: activeView } }));
        return;
      }
      setActiveView('configure');
    },

    // Voucher mode toggle vs Report Change View vs Home Layout (Ctrl+H)
    toggle_voucher_mode: () => {
      if (isReportView(activeView)) {
        window.dispatchEvent(new CustomEvent('lekhapro_report_change_view'));
        return;
      }
      if (activeView === 'dashboard') {
        const nextHome = (pluginSettings?.homeLayoutMode || 'gateway') === 'dashboard' ? 'gateway' : 'dashboard';
        void updatePluginSettings?.({ homeLayoutMode: nextHome });
        return;
      }
      if (activeView === 'vouchers') {
        const activeVoucherType = voucherDraft?.draft?.activeType || 'Sales';
        const isAccountingToggleType = ['Contra', 'Payment', 'Receipt', 'Journal'].includes(activeVoucherType);
        if (!isAccountingToggleType || voucherDraft?.draft?.isDisplayMode) return;
      }
      setIsVisualMode(!isVisualMode);
    },

    // Global actions
    open_goto: () => setIsGoToModalOpen(true),
    toggle_floating_voice: () => (openTab ? openTab('voiceAssistant', 'Voice & Quick Entry') : setActiveView('voiceAssistant')),
    toggle_calculator: () => {
      if (!isCalculatorOpen && document.activeElement instanceof HTMLInputElement) {
        if (document.activeElement.getAttribute('aria-label') !== 'Calculator expression') {
          setLastCalcTargetInput?.(document.activeElement);
        }
      }
      setIsCalculatorOpen?.(!isCalculatorOpen);
    },
    create_master: () => { if (!isMasterModalOpen) openMasterModal('chooser'); },
    print_doc: () => {
      if (activeView === 'vouchers') {
        const evt = new CustomEvent('lekhapro_print_current_voucher', { cancelable: true });
        window.dispatchEvent(evt);
        if (evt.defaultPrevented) return;
      }
      triggerReportPrint();
    },
    export_doc: () => window.dispatchEvent(new CustomEvent('lekhapro_export')),
    lock_screen: () => lock(),
    quit_app: () => setIsExitConfirmOpen(true),
    cancel_or_back: () => {
      if (hasOpenModal()) return;
      if (typeof document !== 'undefined' && document.querySelector('[role="menu"], [role="listbox"]')) return;
      handleEscapeBack();
    },

    // Gateway letter hotkeys (derived 1:1 from Gateway menu items; only trigger if no modal is open)
    ...buildGatewayShortcutHandlers({
      anyModalOpen,
      openMasterModal,
      openVoucherModal,
      setActiveView,
      openTab
    }),
    text_size_up: () => {
      loadAppearanceSettings()
        .then((s) => saveTextSizeSetting(stepTextSize(s.textSize, 1)))
        .catch(() => {});
    },
    text_size_down: () => {
      loadAppearanceSettings()
        .then((s) => saveTextSizeSetting(stepTextSize(s.textSize, -1)))
        .catch(() => {});
    },
  }), [
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToHome,
    jumpToTabIndex,
    setIsShortcutsModalOpen,
    setIsDateModalOpen,
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    openVoucherModal,
    activeView,
    setActiveView,
    openTab,
    setIsGoToModalOpen,
    openMasterModal,
    isMasterModalOpen,
    isShortcutsModalOpen,
    anyModalOpen,
    isVisualMode,
    setIsVisualMode,
    pluginSettings,
    updatePluginSettings,
    setIsExitConfirmOpen,
    isCalculatorOpen,
    setIsCalculatorOpen,
    setLastCalcTargetInput,
    handleEscapeBack,
    lock
  ]);

  useShortcut({
    scope: 'global',
    handlers
  });

  useShortcut({
    scope: 'gateway',
    includeGlobal: false,
    enabled: activeView === 'dashboard' && !anyModalOpen,
    handlers
  });

  return null;
};
