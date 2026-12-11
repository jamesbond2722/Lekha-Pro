import { useState } from 'react';
import { AppView, WorkspaceTab } from '../types';
import { SCREEN_TITLES } from '../labels';
import { clearTabMemory } from '../shared/tabViewMemory';

export function buildWorkspaceTabKey(view: AppView, metadata?: any): string {
  if (view === 'universalReport' && metadata?.reportId) {
    return `${view}_${String(metadata.reportId)}`;
  }
  if (view === 'ledgerStatement') {
    const ledgerKey = metadata?.ledgerId || metadata?.ledgerName;
    if (ledgerKey) return `${view}_${String(ledgerKey)}`;
  }
  if (view === 'stockSummary') {
    const stockKey = metadata?.itemId || metadata?.groupKey;
    if (stockKey) return `${view}_${String(stockKey)}`;
  }
  return view;
}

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

    const tabKey = buildWorkspaceTabKey(view, metadata);
    const existing = tabs.find((t) => t.id === `tab_${tabKey}`);
    if (existing) {
      if (metadata || customTitle) {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === existing.id
              ? { ...t, metadata: metadata ?? t.metadata, title: customTitle || t.title }
              : t
          )
        );
      }
      setActiveTabId(existing.id);
      setTabHistory((prev) => [...prev.filter((id) => id !== existing.id), existing.id]);
      return;
    }

    const newTabId = `tab_${tabKey}`;
    const newTab: WorkspaceTab = {
      id: newTabId,
      title: customTitle || SCREEN_TITLES[view] || view,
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
    clearTabMemory(tabId);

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

  const renameTab = (tabId: string, title: string) =>
    setTabs((prev) => prev.map((t) => (t.id === tabId && t.title !== title ? { ...t, title } : t)));

  const resetTabs = () => {
    setTabs(INITIAL_TABS);
    setActiveTabId('home');
    setTabHistory(['home']);
  };

  return {
    tabs,
    activeTabId,
    activeTab,
    activeView,
    openTab,
    closeTab,
    renameTab,
    switchTab,
    nextTab,
    previousTab,
    closeActiveTab,
    jumpToTabIndex,
    jumpToHome,
    resetTabs,
    setActiveView: openTab
  };
}

export type WorkspaceTabsReturn = ReturnType<typeof useWorkspaceTabs>;
