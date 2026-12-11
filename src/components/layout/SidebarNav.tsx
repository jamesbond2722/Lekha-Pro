import React, { useEffect, useState } from 'react';
import { Plus, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useFeature } from '../../hooks/useFeature';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';
import { buildSidebarNavGroups } from './sidebarNavItems';
import { sidebarHint } from './sidebarShortcutHints';
import { useTranslation } from '../../i18n/LanguageContext';
import { useFocusZone } from '../../hooks/useFocusZone';

export const SidebarNav: React.FC = () => {
  const { activeView, setActiveView, openTab, openVoucherModal, activeCompany, activeTab } = useApp();
  const { t, tr, language } = useTranslation();
  const [manualCollapsed, setManualCollapsed] = useState<boolean | null>(null);
  const { zoneProps } = useFocusZone({ zoneId: 'sidebar', tabId: activeTab?.id });

  useEffect(() => {
    setManualCollapsed(null);
  }, [activeView]);

  const collapsed = manualCollapsed !== null ? manualCollapsed : activeView !== 'dashboard';
  const isInventoryEnabled = useFeature('inventory');
  const isGstEnabled = useFeature('gst');
  const { registry } = useEntityRegistry();

  const entityEntry = activeCompany?.entityType ? registry?.[activeCompany.entityType] : undefined;
  const showPartnerEntries = entityEntry
    ? entityEntry.partnerRecords === true
    : activeCompany?.entityType === 'PARTNERSHIP' || activeCompany?.entityType === 'LLP';

  const visibleGroups = buildSidebarNavGroups({
    activeView,
    isInventoryEnabled,
    isGstEnabled,
    showPartnerEntries,
    setActiveView,
    openTab,
    openVoucherModal,
    t,
    tr,
  });

  return (
    <aside
      aria-label="Primary navigation"
      data-tour-anchor="tour-sidebar-gateway"
      {...zoneProps}
      className={`print:hidden shrink-0 bg-surface border-r border-line flex flex-col select-none transition-all duration-150 ${
        collapsed ? 'w-14' : language === 'en' ? 'w-56' : 'w-[17rem]'
      }`}
    >
      <div className={`p-2.5 border-b border-line flex items-center gap-1.5 ${collapsed ? 'flex-col' : 'justify-between'}`}>
        <button
          type="button"
          data-focus-item="true"
          data-tour-anchor="tour-create-voucher-btn"
          tabIndex={0}
          onClick={() => openVoucherModal('Sales')}
          title="Create new Sales Invoice"
          className={`inline-flex items-center justify-center gap-1.5 rounded-md bg-accent text-accent-fg font-semibold text-xs hover:opacity-95 transition ${
            collapsed ? 'w-9 h-9 p-0' : 'flex-1 h-8 px-3'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span>{t('navNewSale')}</span>}
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={() => setManualCollapsed(!collapsed)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand navigation menu' : 'Collapse navigation menu'}
          className="w-8 h-8 rounded-md border border-line bg-surface-subtle hover:bg-app text-fg-secondary hover:text-fg flex items-center justify-center transition shrink-0"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-2 space-y-3" aria-label="Workspace sections">
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            {!collapsed && (
              <div className="mt-1 px-2.5 py-1 rounded bg-surface-subtle border-l-2 border-accent text-2xs font-bold text-accent uppercase tracking-wider">
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const hint = sidebarHint(item.id, activeView === 'dashboard');
              return (
                <button
                  key={item.id}
                  type="button"
                  data-focus-item="true"
                  data-tour-anchor={`tour-sidebar-${item.id}`}
                  tabIndex={0}
                  onClick={item.onClick}
                  title={hint ? `${item.label} (${hint})` : item.label}
                  aria-current={item.isActive ? 'page' : undefined}
                  className={`w-full flex items-center rounded-md text-xs transition ${
                    collapsed ? 'justify-center p-2' : 'gap-2.5 pl-4 pr-2.5 py-1.5 text-left'
                  } ${
                    item.isActive
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-fg-secondary hover:bg-surface-subtle hover:text-fg'
                  }`}
                >
                  {item.isAi ? (
                    <span className="w-5 h-5 rounded-md bg-gradient-to-br from-accent to-info text-accent-fg flex items-center justify-center shrink-0 shadow-sm ring-1 ring-accent/30">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        item.isActive ? 'text-accent' : 'text-fg-muted'
                      }`}
                    />
                  )}
                  {!collapsed && (
                    <>
                      <span className={`leading-snug text-left break-words ${item.isAi ? 'font-medium text-fg' : ''}`}>{item.label}</span>
                      {item.isAi && !hint && (
                        <span className="ml-auto shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-accent-soft text-accent border border-accent/25">
                          AI
                        </span>
                      )}
                      {hint && (
                        <kbd className="ml-auto shrink-0 text-2xs font-mono px-1 rounded border border-line text-fg-muted">
                          {hint}
                        </kbd>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
};
