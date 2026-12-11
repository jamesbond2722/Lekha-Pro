import React from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { vi } from 'vitest';
import { AppContext, type AppContextType } from '../../src/context/AppContext';
import { LanguageProvider } from '../../src/i18n/LanguageContext';

export function createMockLekhaDb(overrides: Record<string, any> = {}) {
  return {
    listCompanies: vi.fn().mockResolvedValue({ success: true, companies: [] }),
    listRecentCompanies: vi.fn().mockResolvedValue({ success: true, companies: [] }),
    query: vi.fn().mockResolvedValue([]),
    runInTransaction: vi.fn().mockResolvedValue({ success: true, results: [] }),
    postVoucher: vi.fn().mockResolvedValue({ success: true, voucherId: 'vch_1', voucherNumber: '1' }),
    cancelVoucher: vi.fn().mockResolvedValue({ success: true }),
    getCompanyPrefs: vi.fn().mockResolvedValue({ success: true, prefs: {} }),
    setCompanyPrefs: vi.fn().mockResolvedValue({ success: true, prefs: {} }),
    ensureRoundOffLedger: vi.fn().mockResolvedValue({ success: true, ledgerId: 'led_roundoff' }),
    ensureTcsPayableLedger: vi.fn().mockResolvedValue({ success: true, ledgerId: 'led_tcspay' }),
    parseXlsxFile: vi.fn().mockResolvedValue({ success: true, sheets: [] }),
    saveXlsxFile: vi.fn().mockResolvedValue({ success: true, filePath: 'out.xlsx' }),
    ...overrides,
  };
}

export function installMockLekhaBridge(overrides: Record<string, any> = {}) {
  const db = createMockLekhaDb(overrides);
  if (typeof window !== 'undefined') {
    (window as any).lekhaDb = db;
    (window as any).electronAPI = {
      isElectron: true,
      minimize: vi.fn(),
      maximize: vi.fn(),
      close: vi.fn(),
      confirmClose: vi.fn(),
      onRequestClose: vi.fn(() => () => {}),
      isMaximized: vi.fn().mockResolvedValue(false),
      savePdf: vi.fn().mockResolvedValue({ success: true }),
      openFile: vi.fn(),
      showInFolder: vi.fn(),
      openExternal: vi.fn(),
      onOpenCompanyFile: vi.fn(() => () => {}),
    };
  }
  return db;
}

export function createDefaultAppContext(overrides: Partial<AppContextType> = {}): AppContextType {
  return {
    data: null,
    activeCompany: {
      id: 'comp_test',
      name: 'Test Enterprises',
      gstin: '29ABCDE1234F1ZW',
      stateCode: '29',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
    } as any,
    ledgers: [],
    groups: [],
    stockGroups: [],
    categories: [],
    godowns: [],
    units: [],
    stockItems: [],
    vouchers: [],
    pluginSettings: {} as any,
    auditLogs: [],
    loading: false,
    backendError: null,
    tabs: [{ id: 'home', view: 'dashboard', title: 'Home', pinned: true }] as any,
    activeTabId: 'home',
    activeTab: { id: 'home', view: 'dashboard', title: 'Home', pinned: true } as any,
    openTab: vi.fn(),
    closeTab: vi.fn(),
    renameTab: vi.fn(),
    switchTab: vi.fn(),
    nextTab: vi.fn(),
    previousTab: vi.fn(),
    closeActiveTab: vi.fn(),
    jumpToTabIndex: vi.fn(),
    jumpToHome: vi.fn(),
    activeView: 'dashboard',
    setActiveView: vi.fn(),
    isVisualMode: true,
    setIsVisualMode: vi.fn(),
    isAppearanceModalOpen: false,
    setIsAppearanceModalOpen: vi.fn(),
    isGlossaryModalOpen: false,
    setIsGlossaryModalOpen: vi.fn(),
    isExitConfirmOpen: false,
    setIsExitConfirmOpen: vi.fn(),
    handleEscapeBack: vi.fn(),
    currentDate: '2026-12-10',
    setCurrentDate: vi.fn(),
    voucherDraft: {
      draft: { isDirty: false, activeType: 'Sales' },
      setDraft: vi.fn(),
      initDraft: vi.fn(),
      updateDraft: vi.fn(),
      setDisplayMode: vi.fn(),
      resetDraft: vi.fn(),
      showDiscardConfirm: false,
      setShowDiscardConfirm: vi.fn(),
      showSavedPrompt: false,
      setShowSavedPrompt: vi.fn(),
      lastSavedVoucher: null,
      setLastSavedVoucher: vi.fn(),
    } as any,
    forceCloseVoucherTab: vi.fn(),
    isVoucherModalOpen: false,
    voucherModalType: 'Sales',
    editingVoucher: null,
    openVoucherModal: vi.fn(),
    closeVoucherModal: vi.fn(),
    isMasterModalOpen: false,
    masterModalType: 'ledger',
    masterModalCallback: null,
    openMasterModal: vi.fn(),
    closeMasterModal: vi.fn(),
    isGoToModalOpen: false,
    setIsGoToModalOpen: vi.fn(),
    isDateModalOpen: false,
    setIsDateModalOpen: vi.fn(),
    isPeriodModalOpen: false,
    setIsPeriodModalOpen: vi.fn(),
    periodFrom: '2026-04-01',
    periodTo: '2027-03-31',
    setPeriod: vi.fn(),
    isShortcutsModalOpen: false,
    setIsShortcutsModalOpen: vi.fn(),
    isCompanyModalOpen: false,
    setIsCompanyModalOpen: vi.fn(),
    isLockDateModalOpen: false,
    setIsLockDateModalOpen: vi.fn(),
    printVoucher: null,
    setPrintVoucher: vi.fn(),
    printMode: 'taxInvoice',
    setPrintMode: vi.fn(),
    saveVoucher: vi.fn().mockResolvedValue(undefined),
    deleteVoucher: vi.fn().mockResolvedValue(undefined),
    saveLedger: vi.fn().mockResolvedValue(undefined),
    deleteLedger: vi.fn().mockResolvedValue(undefined),
    saveGroup: vi.fn().mockResolvedValue(undefined),
    deleteGroup: vi.fn().mockResolvedValue(undefined),
    saveStockGroup: vi.fn().mockResolvedValue(undefined),
    deleteStockGroup: vi.fn().mockResolvedValue(undefined),
    saveCategory: vi.fn().mockResolvedValue(undefined),
    deleteCategory: vi.fn().mockResolvedValue(undefined),
    saveUnit: vi.fn().mockResolvedValue(undefined),
    deleteUnit: vi.fn().mockResolvedValue(undefined),
    saveGodown: vi.fn().mockResolvedValue(undefined),
    deleteGodown: vi.fn().mockResolvedValue(undefined),
    saveStockItem: vi.fn().mockResolvedValue(undefined),
    deleteStockItem: vi.fn().mockResolvedValue(undefined),
    saveItemGodownBalances: vi.fn().mockResolvedValue(undefined),
    updatePluginSettings: vi.fn().mockResolvedValue(undefined),
    refreshData: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as AppContextType;
}

export function renderWithApp(
  ui: React.ReactElement,
  opts: {
    appOverrides?: Partial<AppContextType>;
    bridgeOverrides?: Record<string, any>;
    renderOptions?: Omit<RenderOptions, 'wrapper'>;
  } = {}
) {
  const bridge = installMockLekhaBridge(opts.bridgeOverrides);
  const ctxValue = createDefaultAppContext(opts.appOverrides);
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <LanguageProvider>
      <AppContext.Provider value={ctxValue}>{children}</AppContext.Provider>
    </LanguageProvider>
  );
  return {
    ...render(ui, { wrapper: Wrapper, ...opts.renderOptions }),
    ctxValue,
    bridge,
  };
}
