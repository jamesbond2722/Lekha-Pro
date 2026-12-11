import { describe, expect, it } from 'vitest';
import {
  balanceSide,
  buildAnswerParts,
  friendlyError,
  isoToDisplayDate,
  parseTypedAmountPaise,
  partyAmbiguousMessage,
  partyNotFoundMessage,
  suggestLedgerNames,
} from '../../src/components/voice/voiceHelpers';

const refs = [
  { id: '1', name: 'Sample Customer A', groupName: 'Sundry Debtors' },
  { id: '2', name: 'Sample Customer A Sample Customer B', groupName: 'Sundry Debtors' },
  { id: '3', name: 'Sample Supplier A Stores', groupName: 'Sundry Creditors' },
  { id: '4', name: 'Cash', groupName: 'Cash-in-Hand' },
];

describe('isoToDisplayDate', () => {
  it('turns ISO into DD-MM-YYYY', () => expect(isoToDisplayDate('2026-12-10')).toBe('10-12-2026'));
  it('leaves other text alone', () => expect(isoToDisplayDate('today')).toBe('today'));
});

describe('balanceSide', () => {
  it('Dr for positive, Cr for negative, blank for zero', () => {
    expect(balanceSide(100)).toBe('Dr');
    expect(balanceSide(-100)).toBe('Cr');
    expect(balanceSide(0)).toBe('');
  });
});

describe('buildAnswerParts', () => {
  it('writes the cash balance sentence with Dr', () => {
    const p = buildAnswerParts('Cash balance', '2026-12-10', 12345600, true);
    expect(p.fullText).toBe('Cash balance as on 10-12-2026: \u20B91,23,456.00 Dr');
  });
  it('shows a negative balance as positive money with Cr', () => {
    expect(buildAnswerParts('Sample Customer A balance', '2026-12-10', -50000, true).amountText).toBe('\u20B9500.00 Cr');
  });
  it('has no Dr/Cr for sales totals', () => {
    const p = buildAnswerParts('Total sales', '2026-12-10', 250000, false);
    expect(p.fullText).toBe('Total sales up to 10-12-2026: \u20B92,500.00');
  });
  it('zero has no side', () => {
    expect(buildAnswerParts('Cash balance', '2026-12-10', 0, true).amountText).toBe('\u20B90.00');
  });
});

describe('parseTypedAmountPaise', () => {
  it('reads rupees as exact paise', () => {
    expect(parseTypedAmountPaise('5000')).toBe(500000);
    expect(parseTypedAmountPaise('1,234.5')).toBe(123450);
  });
  it('returns null for empty, text or zero', () => {
    expect(parseTypedAmountPaise('')).toBeNull();
    expect(parseTypedAmountPaise('abc')).toBeNull();
    expect(parseTypedAmountPaise('0')).toBeNull();
  });
});

describe('suggestLedgerNames', () => {
  it('finds names that contain the typed word', () => {
    expect(suggestLedgerNames('Sample Customer A', refs)).toEqual(['Sample Customer A Sample Customer B', 'Sample Customer A']);
  });
  it('finds a close spelling', () => {
    expect(suggestLedgerNames('Sures', refs)[0]).toBe('Sample Supplier A Stores');
  });
  it('returns nothing for empty or unrelated text', () => {
    expect(suggestLedgerNames('', refs)).toEqual([]);
    expect(suggestLedgerNames('zzzzzzzz', refs)).toEqual([]);
  });
  it('respects the max', () => {
    expect(suggestLedgerNames('Sample Customer A', refs, 1)).toHaveLength(1);
  });
});

describe('messages', () => {
  it('party not found with suggestions', () => {
    expect(partyNotFoundMessage('Sample Customer A', ['A', 'B'])).toBe("I could not find a ledger called 'Sample Customer A'. Did you mean: A, B?");
  });
  it('party not found without suggestions', () => {
    expect(partyNotFoundMessage('Xyz', [])).toContain("'Xyz'");
  });
  it('ambiguous party', () => {
    expect(partyAmbiguousMessage('Ram', ['A', 'B'])).toContain('A, B');
  });
  it('friendlyError never returns empty text', () => {
    expect(friendlyError(new Error('Database is not ready'))).toBe('Something went wrong: Database is not ready');
    expect(friendlyError(undefined)).toBe('Something went wrong. Please try again.');
  });
});
