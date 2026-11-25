import { describe, it, expect } from 'vitest';
import {
  buildToolsMenu,
  flatMenuItems,
  moveMenuIndex,
  assignMnemonic,
  ToolsActions
} from '../src/components/layout/toolsMenuItems';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutDefinitions';

const allHandlers: ToolsActions = {
  backup_restore: () => {},
  tally_xml: () => {},
  companies: () => {},
  working_date: () => {},
  period: () => {},
  lock_books: () => {},
  close_year: () => {},
  change_history: () => {},
  company_features: () => {},
  installation_check: () => {},
  manage_users: () => {},
  lock_screen: () => {},
  guided_mode: () => {},
  classic_mode: () => {},
  shortcuts_help: () => {}
};

describe('Tools menu only lists jobs a screen can do', () => {
  it('shows just the items whose screen handed over an action', () => {
    const groups = buildToolsMenu({ backup_restore: () => {}, period: () => {} }, { isOwner: true });
    const ids = flatMenuItems(groups).map((item) => item.id);

    expect(ids).toEqual(['backup_restore', 'period']);
    expect(groups.map((group) => group.id)).toEqual(['data', 'company']);
  });

  it('hides the Users group from anyone who is not the Owner', () => {
    const staff = flatMenuItems(buildToolsMenu(allHandlers, { isOwner: false })).map((i) => i.id);
    const owner = flatMenuItems(buildToolsMenu(allHandlers, { isOwner: true })).map((i) => i.id);

    expect(staff).not.toContain('manage_users');
    expect(owner).toContain('manage_users');
  });

  it('gives every item in a group its own underlined letter', () => {
    const groups = buildToolsMenu(allHandlers, { isOwner: true });
    for (const group of groups) {
      const letters = group.items.map((item) => item.mnemonic);
      expect(new Set(letters).size).toBe(letters.length);
      for (const item of group.items) {
        expect(item.label.toLowerCase()).toContain(item.mnemonic);
      }
    }
  });

  it('picks a free letter when the first one is taken', () => {
    const taken = new Set(['c']);
    expect(assignMnemonic('Company details', taken)).toBe('o');
  });

  it('wraps with the arrow keys', () => {
    expect(moveMenuIndex(0, -1, 4)).toBe(3);
    expect(moveMenuIndex(3, 1, 4)).toBe(0);
    expect(moveMenuIndex(0, 1, 0)).toBe(-1);
  });
});

describe('Tools and Backup keys live in the one shortcut file', () => {
  it('opens Tools with Alt+T', () => {
    const def = SHORTCUT_DEFINITIONS.find((item) => item.action === 'open_tools');
    expect(def?.keyCombo).toBe('Alt+T');
    expect(def?.allowInModalOpen).toBe(true);
  });

  it('opens Backup and Restore with Ctrl+B', () => {
    const def = SHORTCUT_DEFINITIONS.find((item) => item.action === 'open_backup');
    expect(def?.keyCombo).toBe('Ctrl+B');
  });
});
