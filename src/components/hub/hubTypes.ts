import type { ElementType } from 'react';
import type { AppView, VoucherType } from '../../types';

/** The tabs of the existing Warehouse screen (AdvancedInventoryView) that a hub can show. */
export type InventoryTabId =
  | 'batches' | 'transfers' | 'physical' | 'valuation' | 'reports'
  | 'reorder' | 'orders' | 'priceLevels' | 'manufacturing';

/** What the right-hand pane shows. Every target reuses a screen that already exists. */
export type HubTarget =
  | { kind: 'view'; view: AppView }
  | { kind: 'inventoryTab'; tab: InventoryTabId }
  | { kind: 'voucherRegister'; types: VoucherType[] }
  /** Bills Outstanding, opened on receivables (customers) or payables (suppliers). */
  | { kind: 'billsOutstanding'; side: 'receivable' | 'payable' }
  /** The Day Book, opened on one voucher type. Used for the Sales and Purchase Registers. */
  | { kind: 'dayBookType'; voucherType?: VoucherType }
  /**
   * A screen that keeps its own keys, tab memory or Back button (it would close or replace the hub tab if
   * embedded). Choosing the entry opens it as its own tab; the pane shows a button to open it again.
   */
  | { kind: 'openTab'; view: AppView; title: string; /** Extra tab data, for example { reportId } for the Report viewer. */ metadata?: Record<string, unknown> };

/** Embedded screens send this when their Back button is used, so the hub moves focus to its list. */
export const HUB_FOCUS_LIST_EVENT = 'lekhapro_hub_focus_list';

/** One line of a hub. Adding a screen to a hub means adding one of these. */
export interface HubEntry {
  id: string;
  /** English label; shown through the translator (tr). */
  label: string;
  icon: ElementType;
  target: HubTarget;
  /** Release-scope view that must be enabled, otherwise the entry is hidden. */
  releaseView: string;
  /** Company feature switch the entry needs; when off the entry is greyed with "Turn on in Features". */
  featureKey?: string;
  /** Show the entry only for entity types that keep partner records (partnership, LLP). */
  requires?: 'partners';
  /** Optional shortcut id from the shortcut registry. */
  shortcutId?: string;
}

export interface HubConfig {
  id: string;
  view: AppView;
  title: string;
  defaultSection: string;
  entries: HubEntry[];
}

export type HubEntryState = 'ready' | 'locked';

export interface ResolvedHubEntry {
  entry: HubEntry;
  state: HubEntryState;
}
