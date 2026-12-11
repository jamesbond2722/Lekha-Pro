import { describe, expect, it } from 'vitest';
import {
  isWheelSensitiveInput,
  guardWheelOnNumberInput,
  computeDropdownPlacement,
  parseSmartDateShorthand,
} from '../src/utils/scrollAndFocusGuards';
import {
  resolveEscAction,
  EscRegistry,
  dispatchEsc,
} from '../src/utils/escHierarchy';
import {
  getFunctionStripExtensions,
  SALES_FUNCTION_STRIP_ITEMS,
  PURCHASE_FUNCTION_STRIP_ITEMS,
} from '../src/components/layout/functionStripExtensions';

// ---------------------------------------------------------------------------
// Wheel guard
// ---------------------------------------------------------------------------
function mkInput(tagName: string, type: string | null, role: string | null = null) {
  return {
    tagName,
    type,
    getAttribute: (name: string) => (name === 'data-role' ? role : null),
  };
}

describe('Batch 6 - wheel guard', () => {
  it('flags <input type="number">', () => {
    expect(isWheelSensitiveInput(mkInput('INPUT', 'number'))).toBe(true);
  });

  it('flags <input type="range">', () => {
    expect(isWheelSensitiveInput(mkInput('INPUT', 'range'))).toBe(true);
  });

  it('flags inputs with data-role=amount / qty / percent / int / rate', () => {
    for (const role of ['amount', 'qty', 'percent', 'int', 'rate']) {
      expect(isWheelSensitiveInput(mkInput('INPUT', 'text', role))).toBe(true);
    }
  });

  it('does not flag plain text inputs', () => {
    expect(isWheelSensitiveInput(mkInput('INPUT', 'text'))).toBe(false);
  });

  it('does not flag non-input elements', () => {
    expect(isWheelSensitiveInput(mkInput('DIV', null))).toBe(false);
    expect(isWheelSensitiveInput(null)).toBe(false);
  });

  it('prevent=true for sensitive input with non-zero deltaY', () => {
    const r = guardWheelOnNumberInput(mkInput('INPUT', 'number'), 120);
    expect(r.prevent).toBe(true);
    expect(r.blur).toBe(false);
  });

  it('prevent=false when deltaY is 0', () => {
    expect(guardWheelOnNumberInput(mkInput('INPUT', 'number'), 0).prevent).toBe(false);
  });

  it('prevent=false for text inputs', () => {
    expect(guardWheelOnNumberInput(mkInput('INPUT', 'text'), 120).prevent).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Dropdown placement
// ---------------------------------------------------------------------------
describe('Batch 6 - dropdown placement', () => {
  const viewport = { height: 800 };

  it('opens below when there is ample space below', () => {
    const r = computeDropdownPlacement({
      triggerRect: { top: 100, bottom: 140, height: 40 },
      menuHeight: 300,
      viewport,
    });
    expect(r.placement).toBe('below');
    expect(r.maxHeight).toBeGreaterThanOrEqual(120);
  });

  it('flips upward when space below < menuHeight + 220', () => {
    const r = computeDropdownPlacement({
      triggerRect: { top: 600, bottom: 640, height: 40 },  // 160px below
      menuHeight: 300,
      viewport,
    });
    expect(r.placement).toBe('above');
  });

  it('stays below when there is not enough space above either', () => {
    const r = computeDropdownPlacement({
      triggerRect: { top: 30, bottom: 70, height: 40 },  // 30 above, 730 below
      menuHeight: 200,
      viewport,
    });
    // Plenty below â†’ below.
    expect(r.placement).toBe('below');
  });

  it('respects custom thresholdPx', () => {
    const r = computeDropdownPlacement({
      triggerRect: { top: 600, bottom: 640, height: 40 },
      menuHeight: 200,
      viewport,
      thresholdPx: 10,
    });
    // 160 below, menu 200 â†’ not enough even with threshold 10, but also 600 above â†’ flip.
    expect(r.placement).toBe('above');
  });

  it('maxHeight is at least 120', () => {
    const r = computeDropdownPlacement({
      triggerRect: { top: 780, bottom: 799, height: 19 },
      menuHeight: 500,
      viewport,
    });
    expect(r.maxHeight).toBeGreaterThanOrEqual(120);
  });
});

// ---------------------------------------------------------------------------
// Smart date parser
// ---------------------------------------------------------------------------
describe('Batch 6 - smart date shorthand', () => {
  const TODAY = '2026-04-15';

  it('t = today', () => {
    expect(parseSmartDateShorthand('t', TODAY).isoDate).toBe('2026-04-15');
    expect(parseSmartDateShorthand('T', TODAY).isoDate).toBe('2026-04-15');
  });

  it('y = yesterday', () => {
    expect(parseSmartDateShorthand('y', TODAY).isoDate).toBe('2026-04-14');
  });

  it('yesterday crossing month boundary', () => {
    expect(parseSmartDateShorthand('y', '2026-05-01').isoDate).toBe('2026-04-30');
  });

  it('D-M with current-year fallback', () => {
    expect(parseSmartDateShorthand('1-4', TODAY).isoDate).toBe('2026-04-01');
  });

  it('D-M-YY two-digit year', () => {
    expect(parseSmartDateShorthand('31-3-26', TODAY).isoDate).toBe('2026-03-31');
  });

  it('D-M-YYYY four-digit year', () => {
    expect(parseSmartDateShorthand('31-3-2026', TODAY).isoDate).toBe('2026-03-31');
  });

  it('DDMMYY six digits', () => {
    expect(parseSmartDateShorthand('310326', TODAY).isoDate).toBe('2026-03-31');
  });

  it('YYYY-MM-DD passthrough when valid', () => {
    expect(parseSmartDateShorthand('2026-03-31', TODAY).isoDate).toBe('2026-03-31');
  });

  it('invalid date 31-2 returns ok:false with hint', () => {
    const r = parseSmartDateShorthand('31-2', TODAY);
    expect(r.ok).toBe(false);
    expect(r.hint).toBeDefined();
  });

  it('garbage input returns ok:false with hint, never throws', () => {
    expect(() => parseSmartDateShorthand('hello', TODAY)).not.toThrow();
    expect(parseSmartDateShorthand('hello', TODAY).ok).toBe(false);
  });

  it('empty input returns ok:false with hint', () => {
    const r = parseSmartDateShorthand('', TODAY);
    expect(r.ok).toBe(false);
    expect(r.hint).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Esc hierarchy â€” pure decision function
// ---------------------------------------------------------------------------
describe('Batch 6 - resolveEscAction', () => {
  it('CLOSE_DROPDOWN takes priority over modal + dirty', () => {
    expect(resolveEscAction({ hasOpenDropdown: true, hasOpenModal: true, isDirty: true }))
      .toBe('CLOSE_DROPDOWN');
  });

  it('CLOSE_MODAL when no dropdown open but modal open', () => {
    expect(resolveEscAction({ hasOpenDropdown: false, hasOpenModal: true, isDirty: true }))
      .toBe('CLOSE_MODAL');
  });

  it('PROMPT_DISCARD when only dirty', () => {
    expect(resolveEscAction({ hasOpenDropdown: false, hasOpenModal: false, isDirty: true }))
      .toBe('PROMPT_DISCARD');
  });

  it('NOOP when nothing open and clean', () => {
    expect(resolveEscAction({ hasOpenDropdown: false, hasOpenModal: false, isDirty: false }))
      .toBe('NOOP');
  });
});

// ---------------------------------------------------------------------------
// Esc hierarchy â€” registry + dispatch
// ---------------------------------------------------------------------------
describe('Batch 6 - EscRegistry', () => {
  it('register / unregister works', () => {
    const reg = new EscRegistry();
    const unregister = (() => {
      reg.register({ id: 'a', kind: 'dropdown', onEsc: () => true });
      return () => reg.unregister('a');
    })();
    expect(reg.hasDropdown()).toBe(true);
    unregister();
    expect(reg.hasDropdown()).toBe(false);
  });

  it('dismisses the LAST registered dropdown first (LIFO)', () => {
    const reg = new EscRegistry();
    const order: string[] = [];
    reg.register({ id: 'd1', kind: 'dropdown', onEsc: () => { order.push('d1'); return true; } });
    reg.register({ id: 'd2', kind: 'dropdown', onEsc: () => { order.push('d2'); return true; } });
    reg.dismissTopDropdown();
    expect(order).toEqual(['d2']);
  });

  it('dispatchEsc closes dropdown before modal', () => {
    const reg = new EscRegistry();
    const order: string[] = [];
    reg.register({ id: 'm', kind: 'modal', onEsc: () => { order.push('modal'); return true; } });
    reg.register({ id: 'd', kind: 'dropdown', onEsc: () => { order.push('dropdown'); return true; } });
    const action = dispatchEsc(reg, true, () => order.push('prompt'));
    expect(action).toBe('CLOSE_DROPDOWN');
    expect(order).toEqual(['dropdown']);
  });

  it('dispatchEsc falls through to modal when dropdown returns false', () => {
    const reg = new EscRegistry();
    const order: string[] = [];
    reg.register({ id: 'd', kind: 'dropdown', onEsc: () => false });
    reg.register({ id: 'm', kind: 'modal', onEsc: () => { order.push('modal'); return true; } });
    const action = dispatchEsc(reg, true, () => order.push('prompt'));
    expect(action).toBe('CLOSE_MODAL');
    expect(order).toEqual(['modal']);
  });

  it('dispatchEsc fires prompt callback when only dirty', () => {
    const reg = new EscRegistry();
    let promptFired = false;
    const action = dispatchEsc(reg, true, () => { promptFired = true; });
    expect(action).toBe('PROMPT_DISCARD');
    expect(promptFired).toBe(true);
  });

  it('dispatchEsc fires prompt callback at most once per call', () => {
    const reg = new EscRegistry();
    let count = 0;
    dispatchEsc(reg, true, () => count++);
    expect(count).toBe(1);
  });

  it('dispatchEsc returns NOOP when nothing open and clean', () => {
    const reg = new EscRegistry();
    const action = dispatchEsc(reg, false, () => { throw new Error('should not fire'); });
    expect(action).toBe('NOOP');
  });

  it('clear() empties the registry', () => {
    const reg = new EscRegistry();
    reg.register({ id: 'x', kind: 'modal', onEsc: () => true });
    reg.clear();
    expect(reg.hasModal()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Function strip extensions
// ---------------------------------------------------------------------------
describe('Batch 6 - function strip extensions', () => {
  it('Sales returns 7 items with correct shortcuts', () => {
    const items = getFunctionStripExtensions('Sales');
    expect(items.length).toBe(7);
    const shortcuts = items.map((i) => i.shortcut);
    expect(shortcuts).toContain('F4');
    expect(shortcuts).toContain('F5');
    expect(shortcuts).toContain('F6');
    expect(shortcuts).toContain('F7');
    expect(shortcuts).toContain('F9');
    expect(shortcuts).toContain('Alt+F5');
    expect(shortcuts).toContain('Alt+F6');
  });

  it('Purchase returns 7 items with F8 for Sales mode', () => {
    const items = getFunctionStripExtensions('Purchase');
    expect(items.length).toBe(7);
    expect(items.find((i) => i.id === 'strip.purchase.sales')?.shortcut).toBe('F8');
  });

  it('already-complete voucher types return []', () => {
    for (const vt of ['Contra', 'Payment', 'Receipt', 'Journal', 'Credit Note', 'Debit Note']) {
      expect(getFunctionStripExtensions(vt)).toEqual([]);
    }
  });

  it('unknown voucher type returns []', () => {
    expect(getFunctionStripExtensions('')).toEqual([]);
    expect(getFunctionStripExtensions('Unknown')).toEqual([]);
  });

  it('every Sales item has voucherType=Sales, every Purchase item voucherType=Purchase', () => {
    expect(SALES_FUNCTION_STRIP_ITEMS.every((i) => i.voucherType === 'Sales')).toBe(true);
    expect(PURCHASE_FUNCTION_STRIP_ITEMS.every((i) => i.voucherType === 'Purchase')).toBe(true);
  });

  it('no duplicate ids across Sales and Purchase extensions', () => {
    const ids = new Set<string>();
    for (const i of [...SALES_FUNCTION_STRIP_ITEMS, ...PURCHASE_FUNCTION_STRIP_ITEMS]) {
      expect(ids.has(i.id)).toBe(false);
      ids.add(i.id);
    }
  });
});
