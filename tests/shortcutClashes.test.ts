import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { SHORTCUT_DEFINITIONS, detectShortcutConflicts } from '../src/shortcuts/shortcutMap';
import { comboFor, keyHint } from '../src/shortcuts/shortcutHints';

const SRC = path.resolve(__dirname, '../src');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['shortcuts', 'i18n', 'theme'].includes(e.name)) continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(e.name)) out.push(full);
  }
  return out;
}

describe('Phase 1: shortcut clashes', () => {
  it('has no two shortcuts that clash in overlapping scopes (real definitions)', () => {
    expect(detectShortcutConflicts(SHORTCUT_DEFINITIONS)).toEqual([]);
  });

  it('the detector really fails when a report key reuses a global key', () => {
    const bad = [
      ...SHORTCUT_DEFINITIONS,
      { id: 'bad_report_f8', action: 'x', keyCombo: 'F8', label: 'x', description: 'x', category: 'Report' as const, scope: 'report' as const, key: 'F8' }
    ];
    const found = detectShortcutConflicts(bad);
    expect(found.some((m) => m.includes('bad_report_f8') && m.includes('f8_sales'))).toBe(true);
  });

  it('a planned override must name the global key it replaces', () => {
    const modes = SHORTCUT_DEFINITIONS.filter((s) => s.overrides);
    expect(modes.map((m) => m.id).sort()).toEqual([
      'report_detailed_alt', 'report_group_mode', 'report_ledger_mode', 'report_monthly_mode', 'report_show_profit'
    ]);
    expect(comboFor('report_group_mode')).toBe('F4');
    expect(comboFor('report_ledger_mode')).toBe('F5');
    expect(comboFor('report_monthly_mode')).toBe('F6');
    expect(comboFor('report_show_profit')).toBe('F7');
    expect(comboFor('report_detailed_alt')).toBe('Alt+F5');
  });

  it('an undeclared reuse of F4 in a report is still reported as a clash', () => {
    const bad = [
      ...SHORTCUT_DEFINITIONS,
      { id: 'sneaky', action: 'x', keyCombo: 'F4', label: 'x', description: 'x', category: 'Report' as const, scope: 'report' as const, key: 'F4' }
    ];
    expect(detectShortcutConflicts(bad).some((m) => m.includes('sneaky'))).toBe(true);
  });

  it('an override that names the wrong global key is reported', () => {
    const bad = SHORTCUT_DEFINITIONS.map((s) => (s.id === 'report_group_mode' ? { ...s, overrides: 'f8_sales' } : s));
    expect(detectShortcutConflicts(bad).some((m) => m.includes('Invalid override'))).toBe(true);
  });

  it('two report keys cannot share one key combination', () => {
    const bad = [
      ...SHORTCUT_DEFINITIONS,
      { id: 'dup_f4', action: 'x', keyCombo: 'F4', label: 'x', description: 'x', category: 'Report' as const, scope: 'report' as const, key: 'F4', overrides: 'f4_contra' }
    ];
    expect(detectShortcutConflicts(bad).some((m) => m.includes('dup_f4'))).toBe(true);
  });

  it('KeyboardManager no longer reuses F4-F7 or Alt+F5 as report modes', () => {
    const src = fs.readFileSync(path.join(SRC, 'components/common/KeyboardManager.tsx'), 'utf8');
    expect(src).not.toMatch(/lekhapro_report_(group|ledger|monthly)_mode/);
    expect(src).not.toContain('lekhapro_report_show_profit');
  });

  it('F8 with no modifier belongs only to Sales', () => {
    const plainF8 = SHORTCUT_DEFINITIONS.filter((s) => s.key === 'F8' && !s.altKey && !s.ctrlKey && !s.shiftKey);
    expect(plainF8.map((s) => s.id)).toEqual(['f8_sales']);
  });

  it('Columnar, voucher types, costing column and matrix are registered with their own keys', () => {
    expect(comboFor('report_columnar')).toBe('Alt+F8');
    expect(comboFor('report_voucher_types')).toBe('Alt+V');
    expect(comboFor('report_valuation_mode')).toBe('Alt+F9');
    expect(comboFor('report_movement_matrix')).toBe('Alt+M');
    expect(comboFor('voucher_type_switcher')).toBe('F10');
    expect(comboFor('alt_f7_stock_journal')).toBe('Alt+F7');
    expect(keyHint('no_such_id')).toBe('');
  });

  it('no screen hard-codes a function key outside the shortcut registry', () => {
    const patterns = [
      /(e|event)\.key\s*===\s*'F\d+'/,
      /\b(keys|keyLabel|hotkey|shortcut|keyCombo):\s*'[^']*F\d+'/
    ];
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
        if (patterns.some((p) => p.test(line))) offenders.push(`${path.relative(SRC, file)}:${i + 1}: ${line.trim().slice(0, 90)}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
