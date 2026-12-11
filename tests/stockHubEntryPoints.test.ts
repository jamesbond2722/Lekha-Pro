import { describe, it, expect, vi } from 'vitest';
import { buildSidebarNavGroups } from '../src/components/layout/sidebarNavItems';
import { sidebarHint } from '../src/components/layout/sidebarShortcutHints';
import { GATEWAY_REPORT_HOTKEY_SPECS } from '../src/components/layout/gatewayReportHotkeySpecs';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import { HI_PHASE2_PHRASES } from '../src/i18n/phrases/hi_phase2';
import { KN_PHASE2_PHRASES } from '../src/i18n/phrases/kn_phase2';
import { STOCK_HUB_CONFIG } from '../src/components/hub/stockHubConfig';

const params = (over: object = {}) => ({
  activeView: 'dashboard' as const,
  isInventoryEnabled: true,
  isGstEnabled: true,
  showPartnerEntries: false,
  setActiveView: vi.fn(),
  openTab: vi.fn(),
  openVoucherModal: vi.fn(),
  ...over
});
const stockItem = (groups: ReturnType<typeof buildSidebarNavGroups>) => groups.flatMap((g) => g.items).find((i) => i.id === 'stockHub');

describe('Stock Hub entry points', () => {
  it('the sidebar Stock entry opens the Stock Hub tab', () => {
    const p = params();
    const item = stockItem(buildSidebarNavGroups(p));
    expect(item?.view).toBe('stockHub');
    item!.onClick();
    expect(p.openTab).toHaveBeenCalledWith('stockHub', 'Stock Hub');
  });
  it('the sidebar Stock entry is highlighted on the hub and on the screens it replaced', () => {
    for (const v of ['stockHub', 'stockSummary', 'inventoryHub'] as const) {
      expect(stockItem(buildSidebarNavGroups(params({ activeView: v })))?.isActive).toBe(true);
    }
  });
  it('the Stock entry stays hidden when Inventory is off', () => {
    expect(stockItem(buildSidebarNavGroups(params({ isInventoryEnabled: false })))).toBeUndefined();
  });
  it('keeps its shortcut hint (Gateway S)', () => {
    expect(sidebarHint('stockHub', true)).toBeTruthy();
  });
  it('the Gateway S key now opens the Stock Hub', () => {
    const spec = GATEWAY_REPORT_HOTKEY_SPECS.find((s) => s.id === 'gw_s');
    expect(spec?.view).toBe('stockHub');
    expect(spec?.target).toEqual({ kind: 'view', view: 'stockHub' });
  });
  it('Hindi and Kannada cover the same Phase 2 labels and are wired in', () => {
    const keys = Object.keys(HI_PHASE2_PHRASES);
    expect(Object.keys(KN_PHASE2_PHRASES).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(PHRASE_DICTIONARIES.hi?.[k]).toBe(HI_PHASE2_PHRASES[k]);
      expect(PHRASE_DICTIONARIES.kn?.[k]).toBe(KN_PHASE2_PHRASES[k]);
    }
  });
  it('every hub label has Hindi and Kannada text', () => {
    for (const e of STOCK_HUB_CONFIG.entries) {
      expect(PHRASE_DICTIONARIES.hi?.[e.label], `hi: ${e.label}`).toBeTruthy();
      expect(PHRASE_DICTIONARIES.kn?.[e.label], `kn: ${e.label}`).toBeTruthy();
    }
  });
});
