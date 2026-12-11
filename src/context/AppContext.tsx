import React, { createContext, useContext } from 'react';
import { WorkspaceTab } from '../types';
import { useUIState, AppView } from './useUIState';
import { useDataContext } from './useDataContext';
import { saveCompanyPeriod } from '../services/companyPeriodService';
import { ReportConfigProvider } from './ReportConfigContext';
import type { AppContextType } from './appContextTypes';

export type { AppView, WorkspaceTab, AppContextType };

export const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ui = useUIState();
  const data = useDataContext(ui);

  const companyKey = data.activeCompany?.filePath || data.activeCompany?.id || '';

  const setCurrentDateAndSave = (date: string) => {
    ui.setCurrentDate(date);
    if (companyKey) {
      void saveCompanyPeriod(companyKey, {
        currentDate: date,
        periodFrom: ui.periodFrom,
        periodTo: ui.periodTo
      });
    }
  };

  const setPeriodAndSave = (from: string | null, to: string | null) => {
    const normalizedTo = from && to ? to : null;
    ui.setPeriod(from, normalizedTo);
    if (companyKey) {
      void saveCompanyPeriod(companyKey, {
        currentDate: ui.currentDate,
        periodFrom: from,
        periodTo: normalizedTo
      });
    }
  };

  const value: AppContextType = {
    // Data state
    data: data.data,
    activeCompany: data.activeCompany,
    ledgers: data.ledgers,
    groups: data.groups,
    stockGroups: data.stockGroups,
    categories: data.categories,
    godowns: data.godowns,
    units: data.units,
    stockItems: data.stockItems,
    vouchers: data.vouchers,
    pluginSettings: data.pluginSettings,
    auditLogs: data.auditLogs,
    loading: data.loading,

    // Tabs
    tabs: ui.tabs,
    activeTabId: ui.activeTabId,
    activeTab: ui.activeTab,
    openTab: ui.openTab,
    renameTab: ui.renameTab,
    closeTab: ui.closeTab,
    switchTab: ui.switchTab,
    nextTab: ui.nextTab,
    previousTab: ui.previousTab,
    closeActiveTab: ui.closeActiveTab,
    jumpToTabIndex: ui.jumpToTabIndex,
    jumpToHome: ui.jumpToHome,

    // UI state
    activeView: ui.activeView,
    setActiveView: ui.setActiveView,
    isVisualMode: ui.isVisualMode,
    setIsVisualMode: ui.setIsVisualMode,
    isAppearanceModalOpen: ui.isAppearanceModalOpen,
    setIsAppearanceModalOpen: ui.setIsAppearanceModalOpen,
    isGlossaryModalOpen: ui.isGlossaryModalOpen,
    setIsGlossaryModalOpen: ui.setIsGlossaryModalOpen,
    isExitConfirmOpen: ui.isExitConfirmOpen,
    setIsExitConfirmOpen: ui.setIsExitConfirmOpen,
    handleEscapeBack: ui.handleEscapeBack,
    currentDate: ui.currentDate,
    setCurrentDate: setCurrentDateAndSave,

    // Voucher draft & modal state
    voucherDraft: ui.voucherDraft,
    forceCloseVoucherTab: ui.forceCloseVoucherTab,
    isVoucherModalOpen: ui.isVoucherModalOpen,
    voucherModalType: ui.voucherModalType,
    editingVoucher: ui.editingVoucher,
    openVoucherModal: ui.openVoucherModal,
    closeVoucherModal: ui.closeVoucherModal,

    isMasterModalOpen: ui.isMasterModalOpen,
    masterModalType: ui.masterModalType,
    masterModalCallback: ui.masterModalCallback,
    openMasterModal: ui.openMasterModal,
    closeMasterModal: ui.closeMasterModal,

    isGoToModalOpen: ui.isGoToModalOpen,
    setIsGoToModalOpen: ui.setIsGoToModalOpen,
    isDateModalOpen: ui.isDateModalOpen,
    isPeriodModalOpen: ui.isPeriodModalOpen,
    setIsPeriodModalOpen: ui.setIsPeriodModalOpen,
    periodFrom: ui.periodFrom,
    periodTo: ui.periodTo,
    setPeriod: setPeriodAndSave,
    setIsDateModalOpen: ui.setIsDateModalOpen,
    isShortcutsModalOpen: ui.isShortcutsModalOpen,
    setIsShortcutsModalOpen: ui.setIsShortcutsModalOpen,
    isCompanyModalOpen: ui.isCompanyModalOpen,
    setIsCompanyModalOpen: ui.setIsCompanyModalOpen,
    isLockDateModalOpen: ui.isLockDateModalOpen,
    setIsLockDateModalOpen: ui.setIsLockDateModalOpen,
    isCalculatorOpen: ui.isCalculatorOpen,
    setIsCalculatorOpen: ui.setIsCalculatorOpen,
    lastCalcTargetInput: ui.lastCalcTargetInput,
    setLastCalcTargetInput: ui.setLastCalcTargetInput,

    printVoucher: ui.printVoucher,
    setPrintVoucher: ui.setPrintVoucher,
    printMode: ui.printMode,
    setPrintMode: ui.setPrintMode,

    // Action handlers
    saveVoucher: data.saveVoucher,
    deleteVoucher: data.deleteVoucher,
    saveLedger: data.saveLedger,
    deleteLedger: data.deleteLedger,
    saveGroup: data.saveGroup,
    deleteGroup: data.deleteGroup,
    saveStockGroup: data.saveStockGroup,
    deleteStockGroup: data.deleteStockGroup,
    saveCategory: data.saveCategory,
    deleteCategory: data.deleteCategory,
    saveUnit: data.saveUnit,
    deleteUnit: data.deleteUnit,
    saveGodown: data.saveGodown,
    deleteGodown: data.deleteGodown,
    saveItemGodownBalances: data.saveItemGodownBalances,
    saveStockItem: data.saveStockItem,
    deleteStockItem: data.deleteStockItem,
    saveCompany: data.saveCompany,
    switchCompany: data.switchCompany,
    switchCompanyError: data.switchCompanyError,
    clearSwitchCompanyError: data.clearSwitchCompanyError,
    pendingCompanyAuth: data.pendingCompanyAuth,
    switchAuthBusy: data.switchAuthBusy,
    submitCompanyAuth: data.submitCompanyAuth,
    cancelCompanyAuth: data.cancelCompanyAuth,
    closeCompany: data.closeCompany,
    deleteCompany: data.deleteCompany,
    recentCompanies: data.recentCompanies,
    updatePluginSettings: data.updatePluginSettings,
    handleBackup: data.handleBackup,
    handleRestore: data.handleRestore,
    refreshData: data.refreshData,
    backendError: data.backendError
  };

  return (
    <AppContext.Provider value={value}>
      <ReportConfigProvider companyKey={companyKey}>{children}</ReportConfigProvider>
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
