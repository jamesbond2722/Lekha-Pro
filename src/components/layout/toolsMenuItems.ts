/**
 * The Tools menu (Design D2.2), built as data so a test can prove that only
 * working features are listed. An item appears only when the screen that does
 * the job exists and handed us its action.
 */

export type ToolsActionId =
  | 'backup_restore'
  | 'tally_xml'
  | 'companies'
  | 'close_company'
  | 'working_date'
  | 'period'
  | 'lock_books'
  | 'close_year'
  | 'change_history'
  | 'company_features'
  | 'configure'
  | 'installation_check'
  | 'manage_users'
  | 'lock_screen'
  | 'appearance_settings'
  | 'guided_mode'
  | 'classic_mode'
  | 'shortcuts_help'
  | 'glossary_help';

export type ToolsActions = Partial<Record<ToolsActionId, () => void>>;

export interface ToolsMenuItem {
  id: ToolsActionId;
  label: string;
  /** The letter typed to run it, underlined in the menu. */
  mnemonic: string;
  hint?: string;
}

export interface ToolsMenuGroup {
  id: string;
  label: string;
  items: ToolsMenuItem[];
}

interface GroupSpec {
  id: string;
  label: string;
  ownerOnly?: boolean;
  items: Array<Omit<ToolsMenuItem, 'mnemonic'> & { mnemonic?: string }>;
}

const GROUPS: GroupSpec[] = [
  {
    id: 'data',
    label: 'Backup and data',
    items: [
      { id: 'backup_restore', label: 'Backup and restore', hint: 'Ctrl+B' },
      { id: 'tally_xml', label: 'Import or export Legacy XML' }
    ]
  },
  {
    id: 'company',
    label: 'Company',
    items: [
      { id: 'companies', label: 'Company details and switch', hint: 'F3' },
      { id: 'close_company', label: 'Close company' },
      { id: 'working_date', label: 'Working date', hint: 'F2' },
      { id: 'period', label: 'Reporting period', hint: 'Ctrl+F2' },
      { id: 'lock_books', label: 'Lock books up to a date' },
      { id: 'close_year', label: 'Close financial year' }
    ]
  },
  {
    id: 'users',
    label: 'Users',
    ownerOnly: true,
    items: [
      { id: 'manage_users', label: 'Manage users' },
      { id: 'lock_screen', label: 'Lock screen', hint: 'Ctrl+L' }
    ]
  },
  {
    id: 'settings',
    label: 'Records and settings',
    items: [
      { id: 'change_history', label: 'Change history' },
      { id: 'company_features', label: 'Company features', hint: 'F11' },
      { id: 'configure', label: 'Configure', hint: 'F12' },
      { id: 'installation_check', label: 'Installation check' }
    ]
  },
  {
    id: 'appearance',
    label: 'Appearance',
    items: [
      { id: 'appearance_settings', label: 'Theme and text size' },
      { id: 'guided_mode', label: 'Switch to Guided mode', hint: 'Ctrl+H' },
      { id: 'classic_mode', label: 'Switch to Classic mode', hint: 'Ctrl+H' }
    ]
  },
  {
    id: 'help',
    label: 'Help',
    items: [
      { id: 'shortcuts_help', label: 'Keyboard shortcuts', hint: 'F1' },
      { id: 'glossary_help', label: 'Glossary' }
    ]
  }
];

/** The first letter, made unique inside the group. */
export function assignMnemonic(label: string, taken: Set<string>): string {
  const letters = label.replace(/[^a-zA-Z]/g, '').toLowerCase().split('');
  const free = letters.find((letter) => !taken.has(letter)) || letters[0] || 'x';
  taken.add(free);
  return free;
}

export function buildToolsMenu(
  actions: ToolsActions,
  options: { isOwner: boolean }
): ToolsMenuGroup[] {
  const groups: ToolsMenuGroup[] = [];

  for (const spec of GROUPS) {
    if (spec.ownerOnly && !options.isOwner) continue;

    const taken = new Set<string>();
    const items: ToolsMenuItem[] = [];
    for (const item of spec.items) {
      if (!actions[item.id]) continue;
      const mnemonic = item.mnemonic
        ? (taken.add(item.mnemonic), item.mnemonic)
        : assignMnemonic(item.label, taken);
      items.push({ ...item, mnemonic });
    }
    if (items.length > 0) groups.push({ id: spec.id, label: spec.label, items });
  }

  return groups;
}

export function flatMenuItems(groups: ToolsMenuGroup[]): ToolsMenuItem[] {
  return groups.flatMap((group) => group.items);
}

/** Arrow keys wrap around the menu instead of stopping at the ends. */
export function moveMenuIndex(current: number, step: number, length: number): number {
  if (length === 0) return -1;
  return (current + step + length) % length;
}
