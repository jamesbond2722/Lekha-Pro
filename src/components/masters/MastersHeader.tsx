import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Book,
  Box,
  ChevronDown,
  FolderTree,
  Layers,
  Plus,
  Ruler,
  Search,
  Tag,
  Warehouse
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';

export type MastersTab = 'ledgers' | 'groupSummary' | 'stockTree' | 'stock' | 'groups' | 'units' | 'categories' | 'godowns' | 'costCentres';

interface MastersHeaderProps {
  activeTab: MastersTab;
  setActiveTab: (tab: MastersTab) => void;
  search: string;
  setSearch: (search: string) => void;
  companyName?: string;
  ledgersCount: number;
  groupsCount: number;
  stockItemsCount: number;
  unitsCount: number;
  categoriesCount: number;
  godownsCount: number;
  showGodowns?: boolean;
  showCostCentres?: boolean;
  onBack: () => void;
  onNewGroup?: () => void;
  onNewLedger: () => void;
  onNewStockGroup: () => void;
  onNewStockItem: () => void;
  onNewCategory: () => void;
  onNewUnit: () => void;
  onNewGodown: () => void;
}

export const MastersHeader: React.FC<MastersHeaderProps> = ({
  activeTab,
  setActiveTab,
  search,
  setSearch,
  companyName,
  ledgersCount,
  groupsCount,
  stockItemsCount,
  unitsCount,
  categoriesCount,
  godownsCount,
  showGodowns = true,
  showCostCentres = true,
  onBack,
  onNewGroup,
  onNewLedger,
  onNewStockGroup,
  onNewStockItem,
  onNewCategory,
  onNewUnit,
  onNewGodown
}) => {
  const { t, tr } = useTranslation();
  const searchRef = useRef<HTMLInputElement>(null);
  const [otherOpen, setOtherOpen] = useState(false);
  const [createMoreOpen, setCreateMoreOpen] = useState(false);

  const primaryTabs: Array<[MastersTab, React.ElementType, string]> = [
    ['ledgers', Book, `${tr('Ledgers')} (${ledgersCount})`],
    ['groupSummary', FolderTree, tr('Account Groups')],
    ['stockTree', FolderTree, tr('Stock Groups')],
    ['stock', Box, `${tr('Stock Items')} (${stockItemsCount})`]
  ];

  const secondaryTabs = useMemo(() => {
    const items: Array<{ id: MastersTab; icon: React.ElementType; label: string }> = [
      { id: 'groups', icon: Layers, label: `${tr('Account Groups List')} (${groupsCount})` },
      { id: 'units', icon: Ruler, label: `${tr('Units')} (${unitsCount})` },
      { id: 'categories', icon: Tag, label: `${tr('Categories')} (${categoriesCount})` }
    ];
    if (showGodowns) {
      items.push({ id: 'godowns', icon: Warehouse, label: `${tr('Godowns')} (${godownsCount})` });
    }
    if (showCostCentres) {
      items.push({ id: 'costCentres', icon: Layers, label: tr('Cost Centres & Budgets') });
    }
    return items;
  }, [groupsCount, unitsCount, categoriesCount, godownsCount, showGodowns, showCostCentres, tr]);

  const activeSecondary = secondaryTabs.find((s) => s.id === activeTab);
  const tabsOrder = primaryTabs.map(([id]) => id);

  const handleTabsKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = Math.max(0, tabsOrder.indexOf(activeTab));
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(tabsOrder[(idx + 1) % tabsOrder.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(tabsOrder[(idx - 1 + tabsOrder.length) % tabsOrder.length]);
    } else if (e.key === '/') {
      e.preventDefault();
      searchRef.current?.focus();
    }
  };

  return (
    <div className="space-y-3">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-3 border-b border-line gap-3">
        <div className="flex items-center space-x-3">
          <button
            tabIndex={-1}
            onClick={onBack}
            className="p-2 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg transition"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-fg flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-accent-soft text-accent"><Layers className="w-5 h-5" /></span>
              <span>{t('masManageTitle')}</span>
            </h1>
            <p className="text-xs text-fg-muted mt-0.5">{companyName} • {t('masManageDesc')}</p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-1.5">
          <button
            tabIndex={-1}
            onClick={onNewLedger}
            className="flex items-center space-x-1 bg-accent hover:opacity-95 text-accent-fg px-3 py-1.5 rounded-lg text-xs font-semibold transition shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('New Ledger (Alt+C)')}</span>
          </button>
          <button
            tabIndex={-1}
            onClick={onNewStockItem}
            className="flex items-center space-x-1 bg-surface-subtle hover:bg-app text-accent px-2.5 py-1.5 rounded-lg text-xs font-medium transition border border-line hover:border-accent"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('Stock Item')}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setCreateMoreOpen((v) => !v)}
              className="flex items-center gap-1 bg-surface-subtle hover:bg-app text-fg-secondary hover:text-fg px-2.5 py-1.5 rounded-lg text-xs font-medium transition border border-line"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('More')}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {createMoreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 w-44 bg-surface border border-line rounded-xl shadow-xl z-40 p-1 text-xs"
                onMouseLeave={() => setCreateMoreOpen(false)}
              >
                {onNewGroup && (
                  <button type="button" tabIndex={-1} onClick={() => { setCreateMoreOpen(false); onNewGroup(); }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-accent" /><span>{tr('A/c Group')}</span>
                  </button>
                )}
                <button type="button" tabIndex={-1} onClick={() => { setCreateMoreOpen(false); onNewStockGroup(); }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-accent" /><span>{tr('Stock Group')}</span>
                </button>
                <button type="button" tabIndex={-1} onClick={() => { setCreateMoreOpen(false); onNewCategory(); }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-accent" /><span>{tr('Category')}</span>
                </button>
                <button type="button" tabIndex={-1} onClick={() => { setCreateMoreOpen(false); onNewUnit(); }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-accent" /><span>{tr('Unit')}</span>
                </button>
                {showGodowns && (
                  <button type="button" tabIndex={-1} onClick={() => { setCreateMoreOpen(false); onNewGodown(); }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-accent" /><span>{tr('Godown')}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Primary Tabs + Other Masters menu + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Master categories"
            onKeyDown={handleTabsKeyDown}
            className="flex bg-surface-subtle p-1 rounded-xl border border-line overflow-x-auto gap-1"
          >
            {primaryTabs.map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                tabIndex={-1}
                onClick={() => setActiveTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-1.5 transition whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                    : 'text-fg-secondary hover:text-fg hover:bg-surface'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="relative">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setOtherOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition ${
                activeSecondary
                  ? 'bg-accent text-accent-fg border-accent font-semibold shadow-sm'
                  : 'bg-surface-subtle border-line text-fg-secondary hover:text-fg hover:border-accent'
              }`}
            >
              <span>{activeSecondary ? activeSecondary.label : tr('Other Masters')}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {otherOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-1 w-56 bg-surface border border-line rounded-xl shadow-xl z-40 p-1 text-xs"
                onMouseLeave={() => setOtherOpen(false)}
              >
                {secondaryTabs.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setActiveTab(item.id);
                        setOtherOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center gap-2 transition ${
                        activeTab === item.id ? 'bg-accent text-accent-fg font-semibold' : 'hover:bg-app text-fg'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {activeTab !== 'stockTree' && activeTab !== 'groupSummary' && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-fg-muted" />
            <input
              ref={searchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && search) {
                  e.stopPropagation();
                  setSearch('');
                }
              }}
              placeholder={tr('Search masters (or press /)...')}
              aria-label="Search masters"
              className="w-full bg-surface border border-line focus:border-accent rounded-lg pl-8 pr-3 py-1.5 text-xs text-fg focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
