import { describe, it, expect, vi } from 'vitest';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutMap';
import { buildFunctionStrip } from '../src/components/layout/functionStripItems';

describe('Round 5 Task 1 & 2: shortcut hints sync and voucher bottom strip', () => {
  it('every keyLabel returned by buildFunctionStrip exists in SHORTCUT_DEFINITIONS (or Esc)', () => {
    const combos = new Set(SHORTCUT_DEFINITIONS.map((d) => d.keyCombo));
    const noopActions: any = {
      openDate: vi.fn(),
      openPeriod: vi.fn(),
      openCompany: vi.fn(),
      openVoucher: vi.fn(),
      openFeatures: vi.fn(),
      openConfigure: vi.fn(),
      goHome: vi.fn(),
      toggleDetailed: vi.fn(),
      changeView: vi.fn(),
      openMultiFilter: vi.fn(),
      printReport: vi.fn(),
      exportReport: vi.fn(),
      saveVoucher: vi.fn()
    };

    const states = [
      { activeView: 'dashboard', isVoucherOpen: false, voucherType: 'Sales' },
      { activeView: 'vouchers', isVoucherOpen: true, voucherType: 'Sales' },
      { activeView: 'daybook', isVoucherOpen: false, voucherType: 'Sales' },
      { activeView: 'settings', isVoucherOpen: false, voucherType: 'Sales' }
    ];

    for (const s of states) {
      const items = buildFunctionStrip(s, noopActions);
      for (const item of items) {
        if (item.keyLabel === 'Esc') continue;
        expect(combos.has(item.keyLabel), `Missing shortcut definition for "${item.keyLabel}" on ${s.activeView}`).toBe(true);
      }
    }
  });

  it('voucher strip shows F4..F9, Alt+F5, Alt+F6, Ctrl+A with active voucher type marked', () => {
    const items = buildFunctionStrip(
      { activeView: 'vouchers', isVoucherOpen: true, voucherType: 'Sales' },
      {
        openDate: vi.fn(),
        openPeriod: vi.fn(),
        openCompany: vi.fn(),
        openVoucher: vi.fn(),
        openFeatures: vi.fn(),
        openConfigure: vi.fn(),
        goHome: vi.fn()
      }
    );
    const keys = items.map((i) => i.keyLabel);
    expect(keys).toEqual(['F2', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'Alt+F5', 'Alt+F6', 'Ctrl+A', 'F12', 'Esc']);
    expect(items.filter((i) => i.active).map((i) => i.keyLabel)).toEqual(['F8']);
  });
});
