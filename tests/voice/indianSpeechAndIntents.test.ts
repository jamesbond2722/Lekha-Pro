import { describe, expect, it } from 'vitest';
import { buildCommand } from '../../voice-engine/src/intents/command';
import { matchSpokenParty } from '../../voice-engine/src/entities/matchLedger';
import { parseIndianSpokenAmount } from '../../voice-engine/src/numberWords/indianSpeech';
import type { LedgerRef } from '../../scan-engine/src/core/types';

const TODAY = '2026-12-10';

const LEDGERS: LedgerRef[] = [
  { id: 'l1', name: 'Sample Customer A', groupName: 'Sundry Debtors' },
  { id: 'l2', name: 'Sample Supplier A', groupName: 'Sundry Creditors' },
  { id: 'l3', name: 'Cash', groupName: 'Cash-in-Hand' },
  { id: 'l4', name: 'HDFC Bank', groupName: 'Bank Accounts' },
];

describe('Indian spoken number parsing (paise integers)', () => {
  const amountCases: Array<[string, number]> = [
    ['five thousand', 500000],
    ['paanch hazaar', 500000],
    ['2 lakh 50 thousand', 25000000],
    ['dhai hazaar', 250000],
    ['dedh lakh', 15000000],
    ['5k', 500000],
    ['1.5 lakh', 15000000],
    ['1,25,000', 12500000],
    ['sava sau', 12500],
    ['saade teen hazaar', 350000],
  ];

  it.each(amountCases)('parses "%s" -> %i paise', (phrase, expectedPaise) => {
    expect(parseIndianSpokenAmount(phrase).paise).toBe(expectedPaise);
  });
});

describe('40+ English, Hindi-in-Roman, and Hinglish phrase -> intent cases', () => {
  const phraseCases: Array<[string, string]> = [
    ['what is the cash balance', 'QUERY_CASH_BALANCE'],
    ['cash balance', 'QUERY_CASH_BALANCE'],
    ['nagad balance batao', 'QUERY_CASH_BALANCE'],
    ['naqad kitna hai', 'QUERY_CASH_BALANCE'],
    ['what is the bank balance', 'QUERY_BANK_BALANCE'],
    ['bank balance', 'QUERY_BANK_BALANCE'],
    ['how much does Sample Customer A owe', 'QUERY_BALANCE'],
    ['balance of Sample Customer A', 'QUERY_BALANCE'],
    ['Sample Customer A ka kitna baaki hai', 'QUERY_BALANCE'],
    ['Sample Customer A balance batao', 'QUERY_BALANCE'],
    ['total outstanding', 'QUERY_OUTSTANDING'],
    ['pending outstanding', 'QUERY_OUTSTANDING'],
    ['sales today', 'QUERY_SALES'],
    ['sales this month', 'QUERY_SALES'],
    ['total sales last month', 'QUERY_SALES'],
    ['purchases this month', 'QUERY_PURCHASES'],
    ['purchase today', 'QUERY_PURCHASES'],
    ['top 5 customers owing', 'QUERY_TOP_DEBTORS'],
    ['top debtors', 'QUERY_TOP_DEBTORS'],
    ['who owes me', 'QUERY_TOP_DEBTORS'],
    ['top 5 creditors', 'QUERY_TOP_CREDITORS'],
    ['stock of PVC Pipe', 'QUERY_STOCK'],
    ['available quantity of Cement', 'QUERY_STOCK'],
    ['GST payable this month', 'QUERY_GST_PAYABLE'],
    ['GST liability', 'QUERY_GST_PAYABLE'],
    ['received 5000 from Sample Customer A in cash today', 'DRAFT_RECEIPT'],
    ['received five thousand from Sample Customer A by bank', 'DRAFT_RECEIPT'],
    ['receipt from Sample Customer A 1,25,000 via UPI', 'DRAFT_RECEIPT'],
    ['got 2.5 lakh from Sample Customer A in cheque', 'DRAFT_RECEIPT'],
    ['paanch hazaar Sample Customer A se cash mila', 'DRAFT_RECEIPT'],
    ['Sample Customer A se dedh lakh bank mein aaya', 'DRAFT_RECEIPT'],
    ['Sample Customer A se 5k gpay mila aaj', 'DRAFT_RECEIPT'],
    ['paid 2500 to Sample Supplier A by bank today', 'DRAFT_PAYMENT'],
    ['paid dhai hazaar to Sample Supplier A in cash', 'DRAFT_PAYMENT'],
    ['payment to Sample Supplier A 10000 via NEFT', 'DRAFT_PAYMENT'],
    ['Sample Supplier A ko paanch hazaar cash diya', 'DRAFT_PAYMENT'],
    ['Sample Supplier A ko 2 lakh bhara bank se', 'DRAFT_PAYMENT'],
    ['cancel', 'CANCEL'],
    ['rad', 'CANCEL'],
    ['yes confirm', 'CONFIRM_WORDS'],
    ['haan theek hai', 'CONFIRM_WORDS'],
    ['change amount to 6000', 'CORRECTION'],
  ];

  it.each(phraseCases)('maps "%s" -> %s', (phrase, expectedIntent) => {
    const cmd = buildCommand(phrase, { today: TODAY });
    expect(cmd.intent).toBe(expectedIntent);
  });

  it('extracts slots accurately for Hinglish receipt "paanch hazaar Sample Customer A se cash mila"', () => {
    const cmd = buildCommand('paanch hazaar Sample Customer A se cash mila', { today: TODAY });
    expect(cmd.intent).toBe('DRAFT_RECEIPT');
    expect(cmd.slots.amount?.value).toBe(500000);
    expect(cmd.slots.party?.value).toBe('sample customer a');
    expect(cmd.slots.mode?.value).toBe('cash');
  });

  it('strips Indian honorifics ("Sample Customer A bhai", "Sample Customer A ji", "Mr Sample Customer A") when matching ledgers', () => {
    for (const spoken of ['Sample Customer A bhai', 'Sample Customer A ji', 'Mr Sample Customer A', 'Shri Sample Customer A']) {
      const res = matchSpokenParty(spoken, LEDGERS);
      expect(res.best?.ledgerId).toBe('l1');
    }
  });
});
