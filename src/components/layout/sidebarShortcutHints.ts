import { comboFor } from '../../shortcuts/shortcutHints';

export const SIDEBAR_SHORTCUT_IDS: Record<string, { id: string; always: boolean }> = {
  home: { id: 'tab_home', always: true },
  sales: { id: 'f8_sales', always: true },
  purchase: { id: 'f9_purchase', always: true },
  receipt: { id: 'f6_receipt', always: true },
  daybook: { id: 'gw_d', always: false },
  masters: { id: 'gw_a', always: false },
  bs: { id: 'gw_b', always: false },
  pnl: { id: 'gw_p', always: false },
  tb: { id: 'gw_t', always: false },
  ledger: { id: 'gw_l', always: false },
  outstanding: { id: 'gw_o', always: false },
  stock: { id: 'gw_s', always: false },
  gst: { id: 'gw_g', always: false },
  banking: { id: 'gw_k', always: false },
  tax: { id: 'gw_x', always: false },
  partners: { id: 'gw_q', always: false },
  backup: { id: 'backup_now', always: true },
  settings: { id: 'f12_configure', always: true },
  migration: { id: 'gw_z', always: false }
};

export function sidebarHint(itemId: string, onGatewayHome: boolean): string | undefined {
  const e = SIDEBAR_SHORTCUT_IDS[itemId];
  if (!e || (!e.always && !onGatewayHome)) return undefined;
  return comboFor(e.id);
}
