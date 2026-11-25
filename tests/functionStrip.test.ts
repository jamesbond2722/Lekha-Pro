import { describe, it, expect, vi } from 'vitest';
import { buildFunctionStrip, StripActions } from '../src/components/layout/functionStripItems';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutDefinitions';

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

describe('The bottom strip carries exactly the agreed keys', () => {
  it('lists the twelve keys in order', () => {
    const entries = buildFunctionStrip(idle, actions());
    expect(entries.map((entry) => entry.keyLabel)).toEqual([
      'F2', 'Ctrl+F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F11', 'F12', 'Esc'
    ]);
    expect(entries.map((entry) => entry.label)).toEqual([
      'Date', 'Period', 'Company', 'Contra', 'Payment', 'Receipt', 'Journal', 'Sales',
      'Purchase', 'Features', 'Configure', 'Back'
    ]);
  });

  it('gives every key a working action', () => {
    const a = actions();
    const entries = buildFunctionStrip(idle, a);
    for (const entry of entries) entry.onClick();

    expect(a.openDate).toHaveBeenCalledTimes(1);
    expect(a.openPeriod).toHaveBeenCalledTimes(1);
    expect(a.openCompany).toHaveBeenCalledTimes(1);
    expect(a.openVoucher).toHaveBeenCalledTimes(6);
    expect(a.openFeatures).toHaveBeenCalledTimes(1);
    expect(a.openConfigure).toHaveBeenCalledTimes(1);
    expect(a.goHome).toHaveBeenCalledTimes(1);
  });

  it('marks the voucher and screen that are open', () => {
    const entries = buildFunctionStrip(
      { activeView: 'features', isVoucherOpen: true, voucherType: 'Sales' },
      actions()
    );
    const active = entries.filter((entry) => entry.active).map((entry) => entry.label);
    expect(active).toEqual(['Sales', 'Features']);
  });

  it('keeps every key defined once for the main window', () => {
    for (const entry of buildFunctionStrip(idle, actions())) {
      // F12 also means "toggle detail" inside a dialog, which is a different scope.
      const matches = SHORTCUT_DEFINITIONS.filter(
        (def) => def.keyCombo === entry.keyLabel && def.scope !== 'dialog'
      );
      expect(matches.length, `${entry.keyLabel} is missing from the shortcut file`).toBe(1);
    }
  });
});
