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
    expect(SHORTCUT_DEFINITIONS.length).toBeGreaterThan(20);
    const ids = new Set<string>();

    for (const s of SHORTCUT_DEFINITIONS) {
      expect(s.id).toBeTruthy();
      expect(s.action).toBeTruthy();
      expect(s.keyCombo).toBeTruthy();
      expect(s.label).toBeTruthy();
      expect(s.key).toBeTruthy();
      expect(['global', 'gateway', 'list', 'voucher', 'report', 'welcome', 'dialog']).toContain(s.scope);

      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
    }
  });

  it('contains all required PRD shortcuts', () => {
    const requiredShortcuts = [
      { id: 'f3_company', key: 'F3', action: 'select_company' },
      { id: 'f12_configure', key: 'F12', action: 'configure' },
      { id: 'ctrl_h_mode', key: 'h', ctrlKey: true, action: 'toggle_voucher_mode' },
      { id: 'alt_p_print', key: 'p', altKey: true, action: 'print_doc' },
      { id: 'alt_e_export', key: 'e', altKey: true, action: 'export_doc' },
      { id: 'alt_2_duplicate', key: '2', altKey: true, action: 'duplicate_voucher' },
      { id: 'alt_x_cancel', key: 'x', altKey: true, action: 'cancel_voucher' },
      { id: 'ctrl_q_quit', key: 'q', ctrlKey: true, action: 'quit_app' }
    ];

    for (const req of requiredShortcuts) {
      const found = SHORTCUT_DEFINITIONS.find(s => s.id === req.id);
      expect(found, `Missing shortcut ${req.id}`).toBeDefined();
      expect(found?.action).toBe(req.action);
      expect(found?.key.toLowerCase()).toBe(req.key.toLowerCase());
      if (req.ctrlKey) expect(found?.ctrlKey).toBe(true);
      if (req.altKey) expect(found?.altKey).toBe(true);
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
    const altPDef = SHORTCUT_DEFINITIONS.find(s => s.id === 'alt_p_print')!;
    const ctrlQDef = SHORTCUT_DEFINITIONS.find(s => s.id === 'ctrl_q_quit')!;

    // Event matches
    expect(matchesShortcut({ key: 'w', ctrlKey: true }, ctrlWDef)).toBe(true);
    expect(matchesShortcut({ key: 'F1' }, f1Def)).toBe(true);
    expect(matchesShortcut({ key: 'g', altKey: true }, altGDef)).toBe(true);
    expect(matchesShortcut({ key: 'Tab', ctrlKey: true, shiftKey: true }, ctrlShiftTabDef)).toBe(true);
    expect(matchesShortcut({ key: 'p', altKey: true }, altPDef)).toBe(true);
    expect(matchesShortcut({ key: 'q', ctrlKey: true }, ctrlQDef)).toBe(true);

    // Negative matches (missing or wrong modifiers)
    expect(matchesShortcut({ key: 'w' }, ctrlWDef)).toBe(false);
    expect(matchesShortcut({ key: 'Tab', ctrlKey: true, shiftKey: false }, ctrlShiftTabDef)).toBe(false);
    expect(matchesShortcut({ key: 'p' }, altPDef)).toBe(false);
  });

  it('filters shortcuts by scope and category properly', () => {
    const voucherScope = getShortcutsByScope('voucher');
    expect(voucherScope.some(s => s.id === 'voucher_save')).toBe(true);
    expect(voucherScope.some(s => s.id === 'ctrl_h_mode')).toBe(true);
    expect(voucherScope.some(s => s.id === 'alt_2_duplicate')).toBe(true);
    expect(voucherScope.some(s => s.id === 'tab_close')).toBe(true); // global included

    const ribbonShortcuts = getShortcutsByCategory('FunctionRibbon');
    expect(ribbonShortcuts.some(s => s.id === 'f3_company')).toBe(true);
    expect(ribbonShortcuts.some(s => s.id === 'f12_configure')).toBe(true);

    const reportScope = getShortcutsByScope('report');
    expect(reportScope.some(s => s.action === 'gw_trial_balance')).toBe(false);
    expect(reportScope.some(s => s.action === 'gw_create')).toBe(false);
    const gatewayScope = getShortcutsByScope('gateway');
    expect(gatewayScope.some(s => s.action === 'gw_trial_balance')).toBe(true);
  });
});
