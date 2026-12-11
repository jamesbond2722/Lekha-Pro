import React from 'react';
import { Home, ShoppingBag, ShoppingCart, Package, Scale, FileCheck, Database } from 'lucide-react';
import { AppView, VoucherType } from '../../types';
import { isViewEnabled } from '../../config/releaseScope';
import type { TranslationKey } from '../../i18n/types';
import { translateTerm } from '../../i18n/translate';
import { owningHubView } from '../hub/hubReach';

export interface SidebarNavEntry {
  id: string;
  label: string;
  icon: React.ElementType;
  view?: AppView;
  isActive?: boolean;
  onClick: () => void;
  hidden?: boolean;
  isAi?: boolean;
}

export interface SidebarNavGroup {
  title: string;
  items: SidebarNavEntry[];
}

interface BuildSidebarParams {
  activeView: AppView;
  isInventoryEnabled: boolean;
  isGstEnabled: boolean;
  showPartnerEntries: boolean;
  setActiveView: (view: AppView) => void;
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
  openVoucherModal: (type: VoucherType) => void;
  t?: (key: TranslationKey) => string;
  /** Translates a plain English label (hub names). */
  tr?: (text: string) => string;
}

/**
 * The sidebar: Home and six hub entries. Every other screen is a section of a hub (see hub/hubReach.ts and
 * docs/REACHABILITY.md). isGstEnabled and showPartnerEntries stay in the signature for callers; the Tax and
 * Compliance Hub decides those itself (locked GST sections, partner sections only for partner entities).
 */
export function buildSidebarNavGroups({
  activeView,
  isInventoryEnabled,
  setActiveView,
  openTab,
  t = (key) => translateTerm(key, 'en'),
  tr = (text) => text
}: BuildSidebarParams): SidebarNavGroup[] {
  const owner = owningHubView(activeView);
  const hub = (id: string, view: AppView, title: string, icon: React.ElementType, label: string, hidden = false): SidebarNavEntry => ({
    id,
    label,
    icon,
    view,
    isActive: owner === view,
    onClick: () => openTab(view, title),
    hidden
  });

  const groups: SidebarNavGroup[] = [
    {
      title: t('secOverview'),
      items: [
        {
          id: 'home',
          label: t('navHome'),
          icon: Home,
          view: 'dashboard',
          isActive: activeView === 'dashboard',
          onClick: () => setActiveView('dashboard')
        }
      ]
    },
    {
      title: tr('Work areas'),
      items: [
        hub('salesHub', 'salesHub', 'Sales Hub', ShoppingBag, tr('Sales Hub')),
        hub('purchaseHub', 'purchaseHub', 'Purchase Hub', ShoppingCart, tr('Purchase Hub')),
        hub('stockHub', 'stockHub', 'Stock Hub', Package, t('navStockHub'), !isInventoryEnabled),
        hub('accountsHub', 'accountsHub', 'Accounts Hub', Scale, tr('Accounts Hub')),
        hub('taxHub', 'taxHub', 'Tax and Compliance Hub', FileCheck, tr('Tax and Compliance Hub')),
        hub('dataHub', 'dataHub', 'Data and Settings Hub', Database, tr('Data and Settings'))
      ]
    }
  ];

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.hidden && (!item.view || isViewEnabled(item.view)))
    }))
    .filter((group) => group.items.length > 0);
}
