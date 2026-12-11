import { useState } from 'react';
import { Voucher, VoucherType, AppView } from '../types';
import { getTodayIsoString } from '../utils/formatters';
import { loadDataSync } from '../services/storage';
import { useWorkspaceTabs } from './useWorkspaceTabs';
import { useVoucherDraft } from './useVoucherDraft';

export type { AppView };

export type MasterModalType =
  | 'chooser'
  | 'ledger'
  | 'stockItem'
  | 'group'
  | 'stockGroup'
  | 'category'
  | 'unit'
  | 'godown';

export function useUIState() {
  const workspaceTabs = useWorkspaceTabs();
  const voucherDraft = useVoucherDraft();

  const [isVisualMode, setIsVisualMode] = useState<boolean>(() => {
    const d = loadDataSync();
    return d.pluginSettings?.defaultVisualMode ?? false;
  });
  const [currentDate, setCurrentDate] = useState<string>(getTodayIsoString());

  // Reporting period (Ctrl+F2). Null means "as on the working date".
  const [periodFrom, setPeriodFrom] = useState<string | null>(null);
  const [periodTo, setPeriodTo] = useState<string | null>(null);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState<boolean>(false);

  const setPeriod = (from: string | null, to: string | null) => {
    setPeriodFrom(from);
    setPeriodTo(from && to ? to : null);
  };

  // Master modal state
  const [isMasterModalOpen, setIsMasterModalOpen] = useState<boolean>(false);
  const [masterModalType, setMasterModalType] = useState<MasterModalType>('ledger');

  // Navigation & Utility modals
  const [isGoToModalOpen, setIsGoToModalOpen] = useState<boolean>(false);
  const [isDateModalOpen, setIsDateModalOpen] = useState<boolean>(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState<boolean>(false);
  const [isLockDateModalOpen, setIsLockDateModalOpen] = useState<boolean>(false);
  const [isAppearanceModalOpen, setIsAppearanceModalOpen] = useState<boolean>(false);
  const [isGlossaryModalOpen, setIsGlossaryModalOpen] = useState<boolean>(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState<boolean>(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState<boolean>(false);
  const [lastCalcTargetInput, setLastCalcTargetInput] = useState<HTMLInputElement | null>(null);

  const handleEscapeBack = () => {
    const unwindEvent = new CustomEvent('lekhapro_escape_unwind', { cancelable: true });
    window.dispatchEvent(unwindEvent);
    if (unwindEvent.defaultPrevented) return;

    if (workspaceTabs.activeTabId === 'tab_vouchers') {
      closeVoucherModal();
      return;
    }
    if (workspaceTabs.activeTabId !== 'home') {
      workspaceTabs.closeActiveTab();
      return;
    }
    // On Home, Esc is a safe no-op; quit via Ctrl+Q, Tools -> Quit, or window close.
  };

  // Print modal state
  const [printVoucher, setPrintVoucher] = useState<Voucher | null>(null);
  const [printMode, setPrintMode] = useState<'taxInvoice' | 'thermal'>('taxInvoice');

  // Open voucher in its own workspace tab with draft preservation
  const openVoucherModal = (
    type: VoucherType,
    voucherToEdit?: Voucher,
    preset?: import('./useVoucherDraft').VoucherOpenPreset
  ) => {
    voucherDraft.initDraft(type, voucherToEdit || null, currentDate, preset);
    workspaceTabs.openTab('vouchers', `${type} Voucher`);
  };

  const closeVoucherModal = () => {
    if (voucherDraft.draft.isDirty) {
      voucherDraft.setShowDiscardConfirm(true);
    } else {
      workspaceTabs.closeTab('tab_vouchers');
    }
  };

  const forceCloseVoucherTab = () => {
    voucherDraft.resetDraft();
    workspaceTabs.closeTab('tab_vouchers');
  };

  const [masterModalCallback, setMasterModalCallback] = useState<((id: string, name: string, type: MasterModalType) => void) | null>(null);

  const openMasterModal = (
    type: MasterModalType,
    callback?: (id: string, name: string, type: MasterModalType) => void
  ) => {
    setMasterModalType(type);
    setMasterModalCallback(() => callback || null);
    setIsMasterModalOpen(true);
  };

  const closeMasterModal = () => {
    setIsMasterModalOpen(false);
    setMasterModalCallback(null);
  };

  return {
    // Tabs state & actions
    tabs: workspaceTabs.tabs,
    activeTabId: workspaceTabs.activeTabId,
    activeTab: workspaceTabs.activeTab,
    activeView: workspaceTabs.activeView,
    openTab: workspaceTabs.openTab,
    renameTab: workspaceTabs.renameTab,
    closeTab: (tabId: string) => {
      if (tabId === 'tab_vouchers' && voucherDraft.draft.isDirty) {
        voucherDraft.setShowDiscardConfirm(true);
      } else {
        workspaceTabs.closeTab(tabId);
      }
    },
    switchTab: workspaceTabs.switchTab,
    nextTab: workspaceTabs.nextTab,
    previousTab: workspaceTabs.previousTab,
    closeActiveTab: () => {
      if (workspaceTabs.activeTabId === 'tab_vouchers' && voucherDraft.draft.isDirty) {
        voucherDraft.setShowDiscardConfirm(true);
      } else {
        workspaceTabs.closeActiveTab();
      }
    },
    jumpToTabIndex: workspaceTabs.jumpToTabIndex,
    jumpToHome: workspaceTabs.jumpToHome,
    resetTabs: workspaceTabs.resetTabs,
    setActiveView: workspaceTabs.setActiveView,

    // Voucher draft & modal state
    voucherDraft,
    isVoucherModalOpen: workspaceTabs.activeView === 'vouchers',
    voucherModalType: voucherDraft.draft.activeType,
    editingVoucher: null,
    openVoucherModal,
    closeVoucherModal,
    forceCloseVoucherTab,

    isVisualMode,
    setIsVisualMode,
    currentDate,
    setCurrentDate,

    isMasterModalOpen,
    masterModalType,
    masterModalCallback,
    openMasterModal,
    closeMasterModal,

    isGoToModalOpen,
    setIsGoToModalOpen,
    isDateModalOpen,
    setIsDateModalOpen,
    isPeriodModalOpen,
    setIsPeriodModalOpen,
    periodFrom,
    periodTo,
    setPeriod,
    isShortcutsModalOpen,
    setIsShortcutsModalOpen,
    isCompanyModalOpen,
    setIsCompanyModalOpen,
    isLockDateModalOpen,
    setIsLockDateModalOpen,
    isAppearanceModalOpen,
    setIsAppearanceModalOpen,
    isGlossaryModalOpen,
    setIsGlossaryModalOpen,
    isExitConfirmOpen,
    setIsExitConfirmOpen,
    isCalculatorOpen,
    setIsCalculatorOpen,
    lastCalcTargetInput,
    setLastCalcTargetInput,
    handleEscapeBack,

    printVoucher,
    setPrintVoucher,
    printMode,
    setPrintMode
  };
}

export type UIStateReturn = ReturnType<typeof useUIState>;
