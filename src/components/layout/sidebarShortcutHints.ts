import { comboFor } from '../../shortcuts/shortcutHints';

export const SIDEBAR_SHORTCUT_IDS: Record<string, { id: string; always: boolean }> = {
  home: { id: 'tab_home', always: true },
  // Sidebar entries (Phase 3C): the Gateway keys of the hubs.
  salesHub: { id: 'gw_i', always: false },
  purchaseHub: { id: 'gw_r', always: false },
  stockHub: { id: 'gw_s', always: false },
  accountsHub: { id: 'gw_f', always: false },
  taxHub: { id: 'gw_n', always: false },
  dataHub: { id: 'gw_y', always: false }
};

export function sidebarHint(itemId: string, onGatewayHome: boolean): string | undefined {
  const e = SIDEBAR_SHORTCUT_IDS[itemId];
  if (!e || (!e.always && !onGatewayHome)) return undefined;
  return comboFor(e.id);
}
