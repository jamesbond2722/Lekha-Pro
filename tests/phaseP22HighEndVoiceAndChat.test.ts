/**
 * LekhaPro: Phase P22 — High-End Entry Chat & Voice (Disambiguation, Expanded Intents, Whisper Benchmark) Tests
 */

import { describe, it, expect } from 'vitest';
import {
  detectExpandedChatIntent,
  findLedgerCandidates,
  recommendWhisperModelFromMs
} from '../voice-engine/src/chat/chatEnhancements';

describe('Phase P22: High-End Entry Chat & Voice', () => {
  it('disambiguates multiple matching ledgers and returns exact match when unique', () => {
    const ledgers = [
      { id: 'l1', name: 'Sanjay Traders' },
      { id: 'l2', name: 'Sanjay Hardware' },
      { id: 'l3', name: 'Cash' }
    ];

    const amb = findLedgerCandidates('sanjay', ledgers);
    expect(amb.kind).toBe('ambiguous');
    expect(amb.candidates.length).toBe(2);

    const exact = findLedgerCandidates('Sanjay Traders', ledgers);
    expect(exact.kind).toBe('exact');
    expect(exact.matched?.id).toBe('l1');
  });

  it('detects expanded offline audit, GST, sales, cancel-last, and explain-voucher intents', () => {
    expect(detectExpandedChatIntent('who owes me the most?')).toEqual({ kind: 'TOP_DEBTORS' });
    expect(detectExpandedChatIntent('whom do I owe')).toEqual({ kind: 'TOP_CREDITORS' });
    expect(detectExpandedChatIntent('gst payable this month')).toEqual({ kind: 'GST_PAYABLE' });
    expect(detectExpandedChatIntent('sales this month')).toEqual({ kind: 'SALES_SUMMARY' });
    expect(detectExpandedChatIntent('cancel last entry')).toEqual({ kind: 'CANCEL_LAST' });
    expect(detectExpandedChatIntent('explain voucher #S-101')).toEqual({ kind: 'EXPLAIN_VOUCHER', voucherNumber: 'S-101' });
  });

  it('recommends the optimal Whisper model based on real-time factor', () => {
    expect(recommendWhisperModelFromMs(900, 3).recommendedModel).toBe('large-v3-turbo');
    expect(recommendWhisperModelFromMs(2100, 3).recommendedModel).toBe('small');
    expect(recommendWhisperModelFromMs(3800, 3).recommendedModel).toBe('base');
  });
});
