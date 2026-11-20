import { describe, it, expect } from 'vitest';
import { 
  SHORTCUT_DEFINITIONS, 
  matchesShortcut, 
  detectShortcutConflicts, 
  getShortcutsByScope, 
  getShortcutsByCategory,
  ShortcutDef
} from '../src/shortcuts/shortcutMap';

describe('Central Shortcut Registry', () => {
  it('has valid definitions without duplicates or empty fields', () => {
    expect(SHORTCUT_DEFINITIONS.length).toBeGreaterThan(15);
    const ids = new Set<string>();

    for (const s of SHORTCUT_DEFINITIONS) {
      expect(s.id).toBeTruthy();
      expect(s.action).toBeTruthy();
      expect(s.keyCombo).toBeTruthy();
      expect(s.label).toBeTruthy();
      expect(s.key).toBeTruthy();
      expect(['global', 'list', 'voucher', 'report']).toContain(s.scope);

      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
    }
  });

  it('detects zero conflicts in the active registry', () => {
    const conflicts = detectShortcutConflicts(SHORTCUT_DEFINITIONS);
    expect(conflicts).toEqual([]);
  });

  it('detects deliberate shortcut conflicts within the same scope', () => {
    const conflictingDefs: ShortcutDef[] = [
      {
        id: 'save_1',
        action: 'save_doc',
        keyCombo: 'Ctrl+S',
        label: 'Save',
        description: 'Save document',
        category: 'Global',
        scope: 'global',
        key: 's',
        ctrlKey: true
      },
      {
        id: 'search_1',
        action: 'search_doc',
        keyCombo: 'Ctrl+S',
        label: 'Search',
        description: 'Search document',
        category: 'Global',
        scope: 'global',
        key: 's',
        ctrlKey: true
      }
    ];

    const conflicts = detectShortcutConflicts(conflictingDefs);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0]).toContain('Shortcut conflict: "search_1" conflicts with "save_1" on [Ctrl+S]');
  });

  it('allows identical shortcuts in different non-overlapping scopes', () => {
    const nonConflictingDefs: ShortcutDef[] = [
      {
        id: 'save_voucher',
        action: 'save_voucher',
        keyCombo: 'Ctrl+A',
        label: 'Save Voucher',
        description: 'Save active voucher',
        category: 'Voucher',
        scope: 'voucher',
        key: 'a',
        ctrlKey: true
      },
      {
        id: 'select_all_report',
        action: 'select_all',
        keyCombo: 'Ctrl+A',
        label: 'Select All',
        description: 'Select all report rows',
        category: 'Report',
        scope: 'report',
        key: 'a',
        ctrlKey: true
      }
    ];

    const conflicts = detectShortcutConflicts(nonConflictingDefs);
    expect(conflicts).toEqual([]);
  });

  it('matches keyboard events accurately with modifiers', () => {
    const ctrlWDef = SHORTCUT_DEFINITIONS.find(s => s.id === 'tab_close')!;
    const f1Def = SHORTCUT_DEFINITIONS.find(s => s.id === 'f1_help')!;
    const altGDef = SHORTCUT_DEFINITIONS.find(s => s.id === 'goto_search')!;
    const ctrlShiftTabDef = SHORTCUT_DEFINITIONS.find(s => s.id === 'tab_prev')!;

    // Event matches
    expect(matchesShortcut({ key: 'w', ctrlKey: true }, ctrlWDef)).toBe(true);
    expect(matchesShortcut({ key: 'F1' }, f1Def)).toBe(true);
    expect(matchesShortcut({ key: 'g', altKey: true }, altGDef)).toBe(true);
    expect(matchesShortcut({ key: 'Tab', ctrlKey: true, shiftKey: true }, ctrlShiftTabDef)).toBe(true);

    // Negative matches (missing or wrong modifiers)
    expect(matchesShortcut({ key: 'w' }, ctrlWDef)).toBe(false);
    expect(matchesShortcut({ key: 'Tab', ctrlKey: true, shiftKey: false }, ctrlShiftTabDef)).toBe(false);
  });

  it('filters shortcuts by scope and category properly', () => {
    const voucherScope = getShortcutsByScope('voucher');
    expect(voucherScope.some(s => s.id === 'voucher_save')).toBe(true);
    expect(voucherScope.some(s => s.id === 'tab_close')).toBe(true); // global included

    const tabShortcuts = getShortcutsByCategory('Tabs');
    expect(tabShortcuts.every(s => s.category === 'Tabs')).toBe(true);
    expect(tabShortcuts.some(s => s.id === 'tab_next')).toBe(true);
  });
});
