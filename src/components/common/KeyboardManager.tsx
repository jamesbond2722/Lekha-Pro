import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useShortcut } from '../../shortcuts/useShortcut';

export const KeyboardManager: React.FC = () => {
  const { 
    openVoucherModal, 
    setIsGoToModalOpen, 
    setIsDateModalOpen, 
    setIsPeriodModalOpen,
    setIsCompanyModalOpen,
    isCompanyModalOpen,
    setActiveView, 
    closeVoucherModal, 
    closeMasterModal,
    isVoucherModalOpen,
    isMasterModalOpen,
    isGoToModalOpen,
    isDateModalOpen,
    isPeriodModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome,
    isVisualMode,
    setIsVisualMode
  } = useApp();

  const { lock } = useAuth();

  const anyModalOpen = 
    isVoucherModalOpen || 
    isMasterModalOpen || 
    isGoToModalOpen || 
    isDateModalOpen || 
    isPeriodModalOpen ||
    isShortcutsModalOpen || 
    isCompanyModalOpen;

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

    // Function ribbon / Help
    show_help: () => setIsShortcutsModalOpen(!isShortcutsModalOpen),
    change_date: () => setIsDateModalOpen(true),
    change_period: () => setIsPeriodModalOpen(true),
    select_company: () => setIsCompanyModalOpen(true),
    open_contra: () => openVoucherModal('Contra'),
    open_payment: () => openVoucherModal('Payment'),
    open_receipt: () => openVoucherModal('Receipt'),
    open_journal: () => openVoucherModal('Journal'),
    open_sales: () => openVoucherModal('Sales'),
    open_purchase: () => openVoucherModal('Purchase'),
    open_debit_note: () => openVoucherModal('Debit Note'),
    open_credit_note: () => openVoucherModal('Credit Note'),
    open_features: () => setActiveView('features'),
    open_plugins: () => setActiveView('plugins'),
    configure: () => setActiveView('features'),

    // Voucher mode toggle
    toggle_voucher_mode: () => setIsVisualMode(!isVisualMode),
    duplicate_voucher: () => window.dispatchEvent(new CustomEvent('lekhapro_duplicate_voucher')),
    cancel_voucher: () => window.dispatchEvent(new CustomEvent('lekhapro_cancel_voucher')),

    // Global actions
    open_goto: () => setIsGoToModalOpen(true),
    create_master: () => openMasterModal('ledger'),
    print_doc: () => window.print(),
    export_doc: () => window.dispatchEvent(new CustomEvent('lekhapro_export')),
    lock_screen: () => lock(),
    quit_app: () => {
      if (window.confirm('Are you sure you want to quit LekhaPro?')) {
        window.close();
      }
    },
    cancel_or_back: () => {
      if (isVoucherModalOpen) {
        closeVoucherModal();
        return;
      }
      if (isMasterModalOpen) {
        closeMasterModal();
        return;
      }
      if (isGoToModalOpen) {
        setIsGoToModalOpen(false);
        return;
      }
      if (isDateModalOpen) {
        setIsDateModalOpen(false);
        return;
      }
      if (isPeriodModalOpen) {
        setIsPeriodModalOpen(false);
        return;
      }
      // The company dialog and the new-company wizard own their own Esc
      // (scope 'dialog') so that Esc inside the wizard means "step back".
      if (isShortcutsModalOpen) {
        setIsShortcutsModalOpen(false);
        return;
      }
    },

    // Gateway letter hotkeys (only trigger if no modal is open)
    gw_create: () => { if (!anyModalOpen) openMasterModal('ledger'); },
    gw_alter: () => { if (!anyModalOpen) setActiveView('masters'); },
    gw_vouchers: () => { if (!anyModalOpen) openVoucherModal('Sales'); },
    gw_daybook: () => { if (!anyModalOpen) setActiveView('daybook'); },
    gw_balance_sheet: () => { if (!anyModalOpen) setActiveView('balanceSheet'); },
    gw_pnl: () => { if (!anyModalOpen) setActiveView('pnl'); },
    gw_trial_balance: () => { if (!anyModalOpen) setActiveView('trialBalance'); },
    gw_stock_summary: () => { if (!anyModalOpen) setActiveView('stockSummary'); },
    gw_gst_summary: () => { if (!anyModalOpen) setActiveView('gstHub'); },
    gw_utilities: () => { if (!anyModalOpen) setActiveView('xmlMigration'); },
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
    setActiveView,
    setIsGoToModalOpen,
    openMasterModal,
    isVoucherModalOpen,
    closeVoucherModal,
    isMasterModalOpen,
    closeMasterModal,
    isGoToModalOpen,
    isDateModalOpen,
    isPeriodModalOpen,
    isShortcutsModalOpen,
    isCompanyModalOpen,
    anyModalOpen,
    isVisualMode,
    setIsVisualMode,
    lock
  ]);

  useShortcut({
    scope: 'global',
    handlers
  });

  return null;
};
