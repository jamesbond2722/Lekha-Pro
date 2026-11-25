import { describe, it, expect } from 'vitest';
import {
  ledgerMatches,
  ledgerSearchText,
  orderByRecent,
  rememberRecent,
  RECENT_LEDGER_LIMIT,
  searchLedgers
} from '../src/shared/ledgerSearch';
import { SHORTCUT_DEFINITIONS } from '../src/shortcuts/shortcutDefinitions';

const shah = {
  id: 'led_shah',
  name: 'Shah Traders',
  alias: 'ST-27',
  gstin: '27ABCDE1234F1Z5',
  phone: '98200 11223',
  groupName: 'Sundry Debtors'
};
const rao = {
  id: 'led_rao',
  name: 'Rao Medicals',
  alias: '194J',
  gstin: '29PQRSX4567L1Z2',
  phone: '98450 99887',
  groupName: 'Sundry Creditors'
};

describe('Searching ledgers by anything the accountant remembers', () => {
  it('searches the name, alias, GSTIN, phone and group', () => {
    expect(ledgerMatches(shah, 'shah')).toBe(true);
    expect(ledgerMatches(shah, 'ST 27')).toBe(true);
    expect(ledgerMatches(shah, '27abcde1234f1z5')).toBe(true);
    expect(ledgerMatches(shah, '98200')).toBe(true);
    expect(ledgerMatches(shah, 'debtors')).toBe(true);
    expect(ledgerMatches(rao, 'shah')).toBe(false);
  });

  it('needs every word typed, in any order', () => {
    expect(ledgerMatches(shah, 'traders 98200')).toBe(true);
    expect(ledgerMatches(shah, 'shah 29')).toBe(false);
  });

  it('treats brackets and punctuation as spaces', () => {
    const text = ledgerSearchText({ id: 'x', name: 'TDS on Contractors (194C)', alias: '194C' });
    expect(text).toContain('tds on contractors 194c');
    expect(ledgerMatches({ id: 'x', name: 'TDS on Contractors (194C)' }, '194c')).toBe(true);
  });

  it('returns every ledger for an empty query', () => {
    expect(searchLedgers([shah, rao], '   ')).toHaveLength(2);
    expect(searchLedgers([shah, rao], 'medicals')).toEqual([rao]);
  });
});

describe('Recent-first order without saving anything', () => {
  it('moves the last chosen ledger to the front and keeps the rest in order', () => {
    expect(orderByRecent([shah, rao], ['led_rao']).map((l) => l.id)).toEqual(['led_rao', 'led_shah']);
  });

  it('does not duplicate a ledger and keeps the list short', () => {
    let recent: string[] = [];
    for (let i = 0; i < 12; i += 1) recent = rememberRecent(recent, `led_${i}`);
    expect(recent).toHaveLength(RECENT_LEDGER_LIMIT);
    expect(recent[0]).toBe('led_11');

    recent = rememberRecent(recent, 'led_11');
    expect(recent.filter((id) => id === 'led_11')).toHaveLength(1);
    expect(recent[0]).toBe('led_11');
  });
});

describe('The show-all key is defined in the one shortcut file', () => {
  it('offers Alt+F inside voucher fields', () => {
    const shortcut = SHORTCUT_DEFINITIONS.find((def) => def.action === 'ledger_show_all');
    expect(shortcut).toBeDefined();
    expect(shortcut?.keyCombo).toBe('Alt+F');
    expect(shortcut?.scope).toBe('voucher');
    expect(shortcut?.allowInInputs).toBe(true);
  });

  it('does not reuse Alt+F for anything else', () => {
    const altF = SHORTCUT_DEFINITIONS.filter((def) => def.keyCombo === 'Alt+F');
    expect(altF).toHaveLength(1);
  });
});
