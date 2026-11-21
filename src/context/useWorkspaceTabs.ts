import { useState } from 'react';
import { AppView, WorkspaceTab } from '../types';

export const VIEW_TITLE_MAP: Record<AppView, string> = {
  dashboard: 'Home',
  daybook: 'Day Book',
  trialBalance: 'Trial Balance',
  pnl: 'Profit & Loss',
  balanceSheet: 'Balance Sheet',
  stockSummary: 'Stock Summary',
  gstSummary: 'GST Summary',
  masters: 'Masters',
  partners: 'Partners',
  capitalNote: "Partners' Capital Note",
  xmlMigration: 'Tally XML',
  plugins: 'Plugins',
  features: 'Features (F11)',
  vouchers: 'Vouchers',
  editLog: 'Audit Trail',
  yearEndClosing: 'Year-End Closing',
  universalReport: 'Report',
  systemCheck: 'System Check',
  banking: 'Banking & BRS',
  gstHub: 'GST Hub',
  taxCenter: 'TDS & Tax',
  backupRestore: 'Backup & Restore',
  compliance: 'Compliance Calendar',
  inventoryHub: 'Advanced Inventory',
  institution: 'School / Trust Hub'
};

const INITIAL_TABS: WorkspaceTab[] = [
  {
    id: 'home',
    title: 'Home',
    view: 'dashboard',
    closable: false,
    isPinned: true
  }
];

export function useWorkspaceTabs() {
  const [tabs, setTabs] = useState<WorkspaceTab[]>(INITIAL_TABS);
  const [activeTabId, setActiveTabId] = useState<string>('home');
  const [tabHistory, setTabHistory] = useState<string[]>(['home']);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0] || INITIAL_TABS[0];
  const activeView: AppView = activeTab.view;

  const openTab = (view: AppView, customTitle?: string, metadata?: any) => {
    if (view === 'dashboard') {
      setActiveTabId('home');
      setTabHistory((prev) => [...prev.filter((id) => id !== 'home'), 'home']);
      return;
    }

    const tabKey = metadata?.reportId ? `${view}_${metadata.reportId}` : view;
    const existing = tabs.find((t) => t.id === `tab_${tabKey}` || (t.view === view && view !== 'universalReport'));
    if (existing) {
      if (metadata) {
        existing.metadata = metadata;
      }
      if (customTitle) {
        existing.title = customTitle;
      }
      setActiveTabId(existing.id);
      setTabHistory((prev) => [...prev.filter((id) => id !== existing.id), existing.id]);
      return;
    }

    const newTabId = `tab_${tabKey}`;
    const newTab: WorkspaceTab = {
      id: newTabId,
      title: customTitle || VIEW_TITLE_MAP[view] || view,
      view,
      closable: true,
      metadata
    };

    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTabId);
    setTabHistory((prev) => [...prev.filter((id) => id !== newTabId), newTabId]);
  };

  const closeTab = (tabId: string) => {
    if (tabId === 'home') return;

    const remainingTabs = tabs.filter((t) => t.id !== tabId);
    const updatedHistory = tabHistory.filter((id) => id !== tabId);

    if (activeTabId === tabId) {
      let nextActiveId = 'home';
      for (let i = updatedHistory.length - 1; i >= 0; i--) {
        const histId = updatedHistory[i];
        if (remainingTabs.some((t) => t.id === histId)) {
          nextActiveId = histId;
          break;
        }
      }
      setActiveTabId(nextActiveId);
    }

    setTabs(remainingTabs);
    setTabHistory(updatedHistory);
  };

  const switchTab = (tabId: string) => {
    if (tabs.some((t) => t.id === tabId)) {
      setActiveTabId(tabId);
      setTabHistory((prev) => [...prev.filter((id) => id !== tabId), tabId]);
    }
  };

  const nextTab = () => {
    if (tabs.length <= 1) return;
    const currentIndex = tabs.findIndex((t) => t.id === activeTabId);
    const nextIndex = (currentIndex + 1) % tabs.length;
    switchTab(tabs[nextIndex].id);
  };

  const previousTab = () => {
    if (tabs.length <= 1) return;
    const currentIndex = tabs.findIndex((t) => t.id === activeTabId);
    const prevIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    switchTab(tabs[prevIndex].id);
  };

  const closeActiveTab = () => {
    closeTab(activeTabId);
  };

  const jumpToTabIndex = (index: number) => {
    if (index >= 0 && index < tabs.length) {
      switchTab(tabs[index].id);
    }
  };

  const jumpToHome = () => {
    switchTab('home');
  };

  return {
    tabs,
    activeTabId,
    activeTab,
    activeView,
    openTab,
    closeTab,
    switchTab,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome,
    setActiveView: openTab
  };
}

export type WorkspaceTabsReturn = ReturnType<typeof useWorkspaceTabs>;
