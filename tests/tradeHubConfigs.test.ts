import { describe, it, expect } from 'vitest';
import { SALES_HUB_CONFIG } from '../src/components/hub/salesHubConfig';
import { PURCHASE_HUB_CONFIG } from '../src/components/hub/purchaseHubConfig';
import { resolveHubEntries } from '../src/components/hub/hubEngine';
import { featureKeyForVoucherType } from '../src/shared/voucherTypeFeatures';
import { VIEW_SCOPE, isViewEnabled } from '../src/config/releaseScope';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { GATEWAY_HOTKEY_SPECS } from '../src/components/layout/gatewayHotkeySpecs';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import { HI_PHASE3A_PHRASES } from '../src/i18n/phrases/hi_phase3a';
import { KN_PHASE3A_PHRASES } from '../src/i18n/phrases/kn_phase3a';
import { SCREEN_TITLES } from '../src/labels';

const HUBS = [SALES_HUB_CONFIG, PURCHASE_HUB_CONFIG];
const allOn = { isViewEnabled: () => true, isFeatureOn: () => true as boolean | undefined };

describe('Sales and Purchase hub configs', () => {
  it('Sales Hub has the eight agreed sections, in order, and no E-Invoice entry yet (3E)', () => {
    expect(SALES_HUB_CONFIG.entries.map((e) => e.label)).toEqual([
      'Sales Invoice', 'Quotation', 'Sales Order', 'Delivery Note', 'Credit Note', 'Receipt', 'Customers Outstanding', 'Sales Register'
    ]);
  });
  it('Purchase Hub has the eight agreed sections, in order', () => {
    expect(PURCHASE_HUB_CONFIG.entries.map((e) => e.label)).toEqual([
      'Purchase Bill', 'Scan Bill (AI)', 'Purchase Order', 'Receipt Note', 'Debit Note', 'Payment', 'Suppliers Outstanding', 'Purchase Register'
    ]);
  });
  it.each(HUBS)('$id: ids are unique and the default section exists', (hub) => {
    const ids = hub.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(hub.defaultSection);
  });
  it.each(HUBS)('$id: every entry points at a screen that is enabled in the release scope (no dead link)', (hub) => {
    for (const e of hub.entries) {
      expect(VIEW_SCOPE.some((v) => v.view === e.releaseView), e.id).toBe(true);
      expect(isViewEnabled(e.releaseView as never), e.id).toBe(true);
    }
  });
  it.each(HUBS)('$id: the hub itself is enabled in the release scope', (hub) => {
    expect(isViewEnabled(hub.view)).toBe(true);
  });
  it.each(HUBS)('$id: feature switches match the voucher type rules', (hub) => {
    for (const e of hub.entries) {
      if (e.target.kind !== 'voucherRegister') continue;
      const needed = e.target.types.map((t) => featureKeyForVoucherType(t)).find(Boolean);
      expect(e.featureKey, e.id).toBe(needed);
    }
  });
  it('Bills Outstanding opens on receivables for Sales and payables for Purchase', () => {
    expect(SALES_HUB_CONFIG.entries.find((e) => e.id === 'customersOutstanding')?.target).toEqual({ kind: 'billsOutstanding', side: 'receivable' });
    expect(PURCHASE_HUB_CONFIG.entries.find((e) => e.id === 'suppliersOutstanding')?.target).toEqual({ kind: 'billsOutstanding', side: 'payable' });
  });
  it('the registers open the Day Book on Sales and on Purchase', () => {
    expect(SALES_HUB_CONFIG.entries.find((e) => e.id === 'salesRegister')?.target).toEqual({ kind: 'dayBookType', voucherType: 'Sales' });
    expect(PURCHASE_HUB_CONFIG.entries.find((e) => e.id === 'purchaseRegister')?.target).toEqual({ kind: 'dayBookType', voucherType: 'Purchase' });
  });
  it('only enabled entries show; locked ones stay visible when the feature is off', () => {
    const r = resolveHubEntries(SALES_HUB_CONFIG.entries, {
      isViewEnabled: (v) => v !== 'daybook',
      isFeatureOn: (k) => (k === 'sales_orders' ? false : true)
    });
    expect(r.some((x) => x.entry.id === 'salesRegister')).toBe(false);
    expect(r.find((x) => x.entry.id === 'salesOrder')?.state).toBe('locked');
    expect(r.find((x) => x.entry.id === 'invoice')?.state).toBe('ready');
    expect(resolveHubEntries(PURCHASE_HUB_CONFIG.entries, allOn)).toHaveLength(8);
  });
  it('a switched-off Inventory locks Delivery Note and Receipt Note only', () => {
    const lock = (hub: typeof SALES_HUB_CONFIG) =>
      resolveHubEntries(hub.entries, { ...allOn, isFeatureOn: (k) => k !== 'inventory' }).filter((x) => x.state === 'locked').map((x) => x.entry.id);
    expect(lock(SALES_HUB_CONFIG)).toEqual(['deliveryNote']);
    expect(lock(PURCHASE_HUB_CONFIG)).toEqual(['receiptNote']);
  });
});

describe('Sales and Purchase hub entry points', () => {
  it('Gateway keys I and R open the two hubs and clash with nothing', () => {
    const i = GATEWAY_HOTKEY_SPECS.find((s) => s.id === 'gw_i');
    const r = GATEWAY_HOTKEY_SPECS.find((s) => s.id === 'gw_r');
    expect(i?.target).toEqual({ kind: 'view', view: 'salesHub' });
    expect(r?.target).toEqual({ kind: 'view', view: 'purchaseHub' });
    const keys = GATEWAY_HOTKEY_SPECS.map((s) => s.keyChar.toUpperCase());
    expect(new Set(keys).size).toBe(keys.length);
    expect(detectShortcutConflicts(SHORTCUT_DEFINITIONS)).toEqual([]);
  });
  it('Go To lists both hubs and opens them as tabs', () => {
    const calls: unknown[][] = [];
    const { allOptions } = buildGoToOptions({
      setActiveView: () => {}, openTab: (...a: unknown[]) => { calls.push(a); },
      openVoucherModal: () => {}, closeModal: () => {}, ledgers: [], stockItems: []
    } as never);
    const all = allOptions as { id: string; action: () => void }[];
    all.find((o) => o.id === 'rep_sales_hub')!.action();
    all.find((o) => o.id === 'rep_purchase_hub')!.action();
    expect(calls).toEqual([['salesHub', 'Sales Hub', undefined], ['purchaseHub', 'Purchase Hub', undefined]]);
  });
  it('both hubs have a title label', () => {
    expect(SCREEN_TITLES.salesHub).toBe('Sales Hub');
    expect(SCREEN_TITLES.purchaseHub).toBe('Purchase Hub');
  });
});

describe('Sales and Purchase hub translations', () => {
  it('Hindi and Kannada cover the same Phase 3A labels and are wired in', () => {
    const keys = Object.keys(HI_PHASE3A_PHRASES);
    expect(Object.keys(KN_PHASE3A_PHRASES).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(PHRASE_DICTIONARIES.hi?.[k]).toBe(HI_PHASE3A_PHRASES[k]);
      expect(PHRASE_DICTIONARIES.kn?.[k]).toBe(KN_PHASE3A_PHRASES[k]);
    }
  });
  it.each(HUBS)('$id: every section label and the hub title have Hindi and Kannada text', (hub) => {
    for (const label of [hub.title, ...hub.entries.map((e) => e.label)]) {
      expect(PHRASE_DICTIONARIES.hi?.[label], `hi: ${label}`).toBeTruthy();
      expect(PHRASE_DICTIONARIES.kn?.[label], `kn: ${label}`).toBeTruthy();
    }
  });
});
