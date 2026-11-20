import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useShortcut } from '../../shortcuts/useShortcut';

export const KeyboardManager: React.FC = () => {
  const { 
    openVoucherModal, 
    setIsGoToModalOpen, 
    setIsDateModalOpen, 
    setActiveView, 
    closeVoucherModal, 
    closeMasterModal,
    isVoucherModalOpen,
    isMasterModalOpen,
    isGoToModalOpen,
    isDateModalOpen,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    openMasterModal,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome
  } = useApp();

  const anyModalOpen = isVoucherModalOpen || isMasterModalOpen || isGoToModalOpen || isDateModalOpen || isShortcutsModalOpen;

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
    open_contra: () => openVoucherModal('Contra'),
    open_payment: () => openVoucherModal('Payment'),
    open_receipt: () => openVoucherModal('Receipt'),
    open_journal: () => openVoucherModal('Journal'),
    open_sales: () => openVoucherModal('Sales'),
    open_purchase: () => openVoucherModal('Purchase'),
    open_plugins: () => setActiveView('plugins'),

    // Global actions
    open_goto: () => setIsGoToModalOpen(true),
    create_master: () => openMasterModal('ledger'),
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
    gw_gst_summary: () => { if (!anyModalOpen) setActiveView('gstSummary'); },
    gw_utilities: () => { if (!anyModalOpen) setActiveView('xmlMigration'); },
  }), [
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToHome,
    jumpToTabIndex,
    setIsShortcutsModalOpen,
    setIsDateModalOpen,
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
    isShortcutsModalOpen,
    anyModalOpen
  ]);

  useShortcut({
    scope: 'global',
    handlers
  });

  return null;
};
