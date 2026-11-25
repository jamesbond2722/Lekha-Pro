import React from 'react';
import { useApp } from '../../context/AppContext';
import { KeyboardList } from '../common/KeyboardList';
import { ChevronRight } from 'lucide-react';
import { buildGatewayMenuItems } from './gatewayMenuItems';
import { useFeature } from '../../hooks/useFeature';
import { isViewEnabled } from '../../config/releaseScope';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';

/**
 * One clean list (Design D2.1/D2.2): a section heading, the item name with its
 * underlined key letter, and nothing else. The grey description is now the
 * hover tooltip. Only entries that work for this company and its organisation
 * type are shown.
 */
export const GatewayMenu: React.FC = () => {
  const { activeView, setActiveView, openVoucherModal, openMasterModal, activeCompany } = useApp();

  const isInventoryEnabled = useFeature('inventory');
  const isGstEnabled = useFeature('gst');
  const { registry } = useEntityRegistry();

  const entityEntry = activeCompany?.entityType ? registry?.[activeCompany.entityType] : undefined;
  // Until the registry answers, keep partner entries visible rather than guess.
  const showPartnerEntries = !registry || !entityEntry || entityEntry.partnerRecords === true;

  const rawMenuItems = buildGatewayMenuItems(
    activeView,
    setActiveView,
    openVoucherModal,
    openMasterModal
  );

  const allMenuItems = rawMenuItems.filter((item) => {
    if (item.view && !isViewEnabled(item.view)) return false;
    if (item.featureFlag === 'inventory' && !isInventoryEnabled) return false;
    if (item.featureFlag === 'gst' && !isGstEnabled) return false;
    if (item.partnerOnly && !showPartnerEntries) return false;
    return true;
  });

  return (
    <div className="w-80 max-h-full bg-surface border border-line rounded-lg flex flex-col select-none shadow-lg overflow-hidden">
      <div className="bg-app px-3 py-2 border-b border-line text-center">
        <h2 className="text-sm font-bold text-fg tracking-wide">Gateway of LekhaPro</h2>
      </div>

      <div className="p-2 flex-1 overflow-y-auto min-h-0">
        <KeyboardList
          items={allMenuItems}
          getKey={(item) => item.keyChar}
          getText={(item) => item.title}
          onEnter={(item) => item.action()}
          renderItem={(item, idx, isSelected) => {
            const Icon = item.icon;
            const isFirstInSection = idx === 0 || allMenuItems[idx - 1].section !== item.section;

            return (
              <div key={item.keyChar}>
                {isFirstInSection && (
                  <div className="mt-2 mb-1 text-xs font-bold tracking-wide text-fg-muted border-b border-line pb-1 px-2">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={item.action}
                  title={item.desc}
                  className={`w-full group text-left px-2.5 py-1.5 rounded transition flex items-center justify-between ${
                    isSelected
                      ? 'bg-accent text-accent-fg font-bold'
                      : item.active
                      ? 'bg-app text-fg font-semibold border border-line'
                      : 'hover:bg-app text-fg'
                  }`}
                >
                  <span className="flex items-center space-x-2.5 min-w-0">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-accent-fg' : 'text-fg-muted group-hover:text-accent'
                      }`}
                    />
                    <span className="text-xs flex items-center leading-tight truncate">
                      {item.beforeChar && <span>{item.beforeChar}</span>}
                      <u
                        className={`font-bold ${
                          isSelected ? 'text-accent-fg' : 'text-accent'
                        }`}
                      >
                        {item.char}
                      </u>
                      <span>{item.afterChar}</span>
                    </span>
                  </span>
                  <ChevronRight
                    className={`w-3 h-3 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                      isSelected ? 'text-accent-fg' : 'text-fg-muted'
                    }`}
                  />
                </button>
              </div>
            );
          }}
        />
      </div>

      <div className="bg-app px-2 py-1.5 border-t border-line text-xs text-fg-muted text-center">
        ↑↓ move · Enter open · type the underlined letter
      </div>
    </div>
  );
};
