import type { AppView } from '../../types';
import type { HubConfig, HubTarget } from './hubTypes';
import { SALES_HUB_CONFIG } from './salesHubConfig';
import { PURCHASE_HUB_CONFIG } from './purchaseHubConfig';
import { STOCK_HUB_CONFIG } from './stockHubConfig';
import { ACCOUNTS_HUB_CONFIG } from './accountsHubConfig';
import { TAX_HUB_CONFIG } from './taxHubConfig';
import { DATA_HUB_CONFIG } from './dataHubConfig';

/** The six hubs, in the order the sidebar lists them. */
export const ALL_HUBS: HubConfig[] = [
  SALES_HUB_CONFIG,
  PURCHASE_HUB_CONFIG,
  STOCK_HUB_CONFIG,
  ACCOUNTS_HUB_CONFIG,
  TAX_HUB_CONFIG,
  DATA_HUB_CONFIG
];

/** The screen (AppView) a hub section really shows or opens. */
export function targetView(target: HubTarget): AppView {
  switch (target.kind) {
    case 'view':
    case 'openTab':
      return target.view;
    case 'inventoryTab':
      return 'inventoryHub';
    case 'voucherRegister':
      return 'vouchers';
    case 'billsOutstanding':
      return 'billsOutstanding';
    case 'dayBookType':
      return 'daybook';
  }
}

/** Every screen a hub can show, not counting the hub itself. */
export function hubScreens(hub: HubConfig): AppView[] {
  return Array.from(new Set(hub.entries.map((e) => targetView(e.target))));
}

/**
 * The hub that alone owns a screen, or undefined when the screen is shared (for example vouchers, Day Book and
 * Bills Outstanding appear in several hubs) or belongs to none. Used to light up the right sidebar entry.
 */
export function owningHubView(view: AppView): AppView | undefined {
  if (ALL_HUBS.some((h) => h.view === view)) return view;
  const owners = ALL_HUBS.filter((h) => hubScreens(h).includes(view));
  return owners.length === 1 ? owners[0].view : undefined;
}
