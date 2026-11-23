import { ShortcutDef } from './shortcutTypes';

/**
 * Welcome screen keys. Scope `welcome` is separate from `global` on purpose:
 * the Welcome screen is only mounted when no company is open, so its plain
 * letters (`C`, `O`) must not collide with the Gateway letters (`C` = Create
 * Master, `S` = Stock Summary) used once a company is open.
 */
export const ONBOARDING_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'welcome_create_company',
    action: 'welcome_create_company',
    keyCombo: 'C',
    label: 'Create Company',
    description: 'Start the new company setup wizard',
    category: 'Onboarding',
    scope: 'welcome',
    key: 'c',
    allowInInputs: false,
    allowInModalOpen: false
  },
  {
    id: 'welcome_open_company',
    action: 'welcome_open_company',
    keyCombo: 'O',
    label: 'Open Company',
    description: 'Open an existing .lekha company file',
    category: 'Onboarding',
    scope: 'welcome',
    key: 'o',
    allowInInputs: false,
    allowInModalOpen: false
  }
];
