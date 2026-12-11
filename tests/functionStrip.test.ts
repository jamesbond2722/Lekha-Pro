import { describe, it, expect, vi } from 'vitest';
import { buildFunctionStrip, StripActions } from '../src/components/layout/functionStripItems';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutMap';

function actions(): StripActions {
  return {
    openDate: vi.fn(),
    openPeriod: vi.fn(),
    openCompany: vi.fn(),
    openVoucher: vi.fn(),
    openFeatures: vi.fn(),
    openConfigure: vi.fn(),
    goHome: vi.fn()
  };
}

const idle = { activeView: 'dashboard', isVoucherOpen: false, voucherType: 'Payment' };

describe('The bottom strip is contextual and never duplicates active bars', () => {
  it('lists focused voucher & settings keys on Home without duplicating TopBar date/company', () => {
    const entries = buildFunctionStrip(idle, actions());
    expect(entries.map((entry) => entry.keyLabel)).toEqual([
      'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F11', 'F12'
    ]);
    expect(entries.map((entry) => entry.label)).toEqual([
      'Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase', 'Features', 'Configure'
    ]);
  });

  it('hides duplicate F4..F9 voucher buttons inside voucher entry', () => {
    const voucherEntries = buildFunctionStrip(
      { activeView: 'vouchers', isVoucherOpen: true, voucherType: 'Sales' },
      actions()
    );
    expect(voucherEntries.map((e) => e.keyLabel)).toEqual(['F2', 'F11', 'F12', 'Esc']);
  });

  it('gives every contextual key a working action and highlights active settings view', () => {
    const a = actions();
    for (const entry of buildFunctionStrip(idle, a)) entry.onClick();
    expect(a.openVoucher).toHaveBeenCalledTimes(6);
    expect(a.openFeatures).toHaveBeenCalledTimes(1);
    expect(a.openConfigure).toHaveBeenCalledTimes(1);

    const reportEntries = buildFunctionStrip(
      { activeView: 'features', isVoucherOpen: false, voucherType: 'Payment' },
      actions()
    );
    expect(reportEntries.map((e) => e.keyLabel)).toEqual(['Ctrl+F2', 'F11', 'F12', 'Esc']);
    expect(reportEntries.filter((e) => e.active).map((e) => e.label)).toEqual(['Features']);
  });

  it('keeps every contextual key defined once in the shortcut file', () => {
    const contexts = [
      idle,
      { activeView: 'vouchers', isVoucherOpen: true, voucherType: 'Sales' },
      { activeView: 'trialBalance', isVoucherOpen: false, voucherType: 'Payment' }
    ];
    for (const ctx of contexts) {
      for (const entry of buildFunctionStrip(ctx, actions())) {
        const matches = SHORTCUT_DEFINITIONS.filter(
          (def) => def.keyCombo === entry.keyLabel && def.scope !== 'dialog' && def.scope !== 'welcome'
        );
        expect(matches.length, `${entry.keyLabel} is missing from the shortcut file`).toBe(1);
      }
    }
  });
});
