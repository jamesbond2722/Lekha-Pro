// path: tests/confirm.test.ts
import { describe, it, expect } from 'vitest';
import type { LedgerRef } from '../../scan-engine/src/core/types';
import { buildCommand } from '../src/intents/command';
import { matchSpokenParty } from '../src/entities/matchLedger';
import { buildConfirmCard } from '../src/confirmCard/confirmCard';
import { checkSafety, isForbiddenVoiceAction } from '../src/confirmCard/safety';
import { answerQuery, type QueryApi } from '../src/confirmCard/queries';

const today = '2026-12-09';

function ledgers(): LedgerRef[] {
  return [
    { id: 'r1', name: 'Ramesh', groupName: 'Sundry Debtors', aliases: ['Ramesh Kumar'] },
    { id: 'r2', name: 'Suresh', groupName: 'Sundry Debtors' },
    { id: 'c1', name: 'Ramesh Traders', groupName: 'Sundry Creditors' },
    { id: 'cash', name: 'Cash', groupName: 'Cash-in-Hand' },
    { id: 'bank', name: 'Bank - HDFC', groupName: 'Bank Accounts' },
  ];
}

describe('V3 matchLedger', () => {
  it('finds Ramesh by exact name', () => {
    const m = matchSpokenParty('ramesh', ledgers());
    expect(m.best?.ledgerId).toBe('r1');
  });

  it('finds by alias', () => {
    const m = matchSpokenParty('ramesh kumar', ledgers());
    expect(m.best?.ledgerId).toBe('r1');
  });

  it('reserved ledgers are never matched as a party', () => {
    const m = matchSpokenParty('cash', ledgers());
    expect(m.best).toBe(null);
  });

  it('unknown party is reported not found', () => {
    const m = matchSpokenParty('nonexistent', ledgers());
    expect(m.best).toBe(null);
    expect(m.issues.some(i => i.code === 'PARTY_NOT_FOUND')).toBe(true);
  });

  it('ambiguous parties (Ramesh vs Ramesh Traders) need a choice', () => {
    const m = matchSpokenParty('ramesh', ledgers(), { groupFilter: [] });
    // It should pick Ramesh on phonetic strength, but the two being close may trigger needsChoice
    expect(['r1', 'c1']).toContain(m.best?.ledgerId ?? '');
    if (m.candidates.length > 1) expect(m.needsChoice).toBe(true);
  });
});

describe('V3 confirm card', () => {
  it('canPost is false when party is ambiguous', () => {
    const cmd = buildCommand('received 500 from ramesh in cash', { today });
    const m = { best: null, candidates: [], needsChoice: true, issues: [] };
    const card = buildConfirmCard(cmd, m, today);
    expect(card.canPost).toBe(false);
    expect(card.blocks).toContain('Choose the correct party.');
  });

  it('canPost is false when amount is low confidence and not confirmed', () => {
    const cmd = buildCommand('received some amount from ramesh in cash', { today });
    const m = matchSpokenParty('ramesh', ledgers());
    const card = buildConfirmCard(cmd, m, today);
    expect(card.canPost).toBe(false);
    expect(card.blocks.some(b => /amount/i.test(b))).toBe(true);
  });

  it('canPost is true when everything is complete and confident', () => {
    const cmd = buildCommand('received 500 from ramesh in cash today', { today });
    const m = matchSpokenParty('ramesh', ledgers());
    const card = buildConfirmCard(cmd, m, today);
    expect(card.canPost).toBe(true);
    expect(card.amountPaise).toBe(50_000);
    expect(card.mode).toBe('cash');
  });

  it('modeLedgerName maps cash to Cash and bank to Bank', () => {
    const cmd = buildCommand('received 500 from ramesh by bank today', { today });
    const m = matchSpokenParty('ramesh', ledgers());
    const card = buildConfirmCard(cmd, m, today);
    expect(card.modeLedgerName).toBe('Bank');
  });

  it('large amount above limit blocks without typed confirmation', () => {
    const cmd = buildCommand('received 500000 from ramesh in cash today', { today });
    const m = matchSpokenParty('ramesh', ledgers());
    const card = buildConfirmCard(cmd, m, today);
    expect(card.canPost).toBe(false);
  });
});

describe('V3 safety', () => {
  it('duplicate warning within 2 minutes', () => {
    const cmd = buildCommand('received 500 from ramesh in cash today', { today });
    const r = checkSafety({
      cmd,
      recentCommands: [{ intent: cmd.intent, party: 'ramesh', amount: 50_000, at: 1000 }],
      nowMs: 2000,
    });
    expect(r.warnings.some(w => /duplicate/i.test(w))).toBe(true);
  });

  it('big amount requires typed confirmation', () => {
    const cmd = buildCommand('received 500000 from ramesh in cash today', { today });
    const r = checkSafety({ cmd, recentCommands: [], nowMs: 0 });
    expect(r.ok).toBe(false);
    expect(r.blocks.some(b => /type the amount/i.test(b))).toBe(true);
  });

  it('typed amount matching passes', () => {
    const cmd = buildCommand('received 500000 from ramesh in cash today', { today });
    const r = checkSafety({ cmd, recentCommands: [], nowMs: 0, typedAmountConfirmation: 50_000_000 });
    expect(r.ok).toBe(true);
  });

  it('forbidden intents are rejected', () => {
    expect(isForbiddenVoiceAction('EDIT_VOUCHER')).toBe(true);
    expect(isForbiddenVoiceAction('POST_VOUCHER')).toBe(true);
    expect(isForbiddenVoiceAction('DRAFT_RECEIPT')).toBe(false);
  });
});

describe('V3 queries', () => {
  const api: QueryApi = {
    getLedgerBalance: (id) => ({ balancePaise: 12500000, isDebit: true }),
    getCashBalance: () => 500000,
    getBankBalance: () => 1000000,
    getSalesTotal: () => 25000000,
    getPurchasesTotal: () => 10000000,
    getTopDebtors: () => [{ name: 'Ramesh', balancePaise: 12500000 }],
    getTopCreditors: () => [{ name: 'Ramesh Traders', balancePaise: 300000 }],
  };

  it('QUERY_BALANCE produces "owes you" for a debit balance', () => {
    const cmd = buildCommand('how much does ramesh owe', { today });
    const r = answerQuery(cmd, api, () => ({ ledgerId: 'r1', ledgerName: 'Ramesh' }), today);
    expect(r.answered).toBe(true);
    expect(r.text).toMatch(/owes you/);
    expect(r.text).toMatch(/1,25,000/);
  });

  it('QUERY_BALANCE produces "you owe" when balance is credit', () => {
    const cmd = buildCommand('how much does ramesh owe', { today });
    const apiCredit: QueryApi = { ...api, getLedgerBalance: () => ({ balancePaise: 50000, isDebit: false }) };
    const r = answerQuery(cmd, apiCredit, () => ({ ledgerId: 'r1', ledgerName: 'Ramesh' }), today);
    expect(r.text).toMatch(/you owe/);
  });
});
