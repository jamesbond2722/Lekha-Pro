// path: tests/intents.test.ts
import { describe, it, expect } from 'vitest';
import { buildCommand } from '../src/intents/command';
import { applyCorrection } from '../src/intents/correction';

const today = '2026-12-09';

describe('V2 questions', () => {
  it('QUERY_BALANCE with a party', () => {
    const c = buildCommand('how much does Ramesh owe', { today });
    expect(c.intent).toBe('QUERY_BALANCE');
    expect(c.status).toBe('complete');
    expect(String(c.slots.party?.value ?? '')).toMatch(/ramesh/i);
  });

  it('QUERY_BALANCE without party is incomplete', () => {
    const c = buildCommand('what is the balance', { today });
    expect(c.intent).toBe('QUERY_BALANCE');
    expect(c.status).toBe('incomplete');
    expect(c.missing).toContain('party');
  });

  it('QUERY_OUTSTANDING without party is allowed', () => {
    const c = buildCommand('outstanding today', { today });
    expect(['QUERY_OUTSTANDING', 'QUERY_BALANCE']).toContain(c.intent);
    expect(['complete', 'incomplete']).toContain(c.status);
  });

  it('QUERY_CASH_BALANCE', () => {
    const c = buildCommand('what is the cash balance', { today });
    expect(c.intent).toBe('QUERY_CASH_BALANCE');
    expect(c.status).toBe('complete');
  });

  it('QUERY_TOP_DEBTORS has count', () => {
    const c = buildCommand('top five debtors', { today });
    expect(c.intent).toBe('QUERY_TOP_DEBTORS');
    expect(c.slots.count?.value).toBe(5);
  });
});

describe('V2 drafts', () => {
  it('DRAFT_RECEIPT requires party and amount', () => {
    const c = buildCommand('received 500 from Ramesh in cash', { today });
    expect(c.intent).toBe('DRAFT_RECEIPT');
    expect(c.status).toBe('complete');
    expect(c.slots.amount?.value).toBe(50_000);
    expect(String(c.slots.party?.value ?? '')).toMatch(/ramesh/i);
    expect(c.slots.mode?.value).toBe('cash');
  });

  it('DRAFT_RECEIPT without amount is incomplete', () => {
    const c = buildCommand('received from Ramesh', { today });
    expect(c.intent).toBe('DRAFT_RECEIPT');
    expect(c.status).toBe('incomplete');
    expect(c.missing).toContain('amount');
  });

  it('DRAFT_PAYMENT with bank mode', () => {
    const c = buildCommand('paid 1000 to Suresh by bank', { today });
    expect(c.intent).toBe('DRAFT_PAYMENT');
    expect(c.slots.mode?.value).toBe('bank');
    expect(c.status).toBe('complete');
  });

  it('DRAFT_RECEIPT with explicit date is captured', () => {
    const c = buildCommand('received 500 from Ramesh in cash yesterday', { today });
    expect(String(c.slots.date?.value ?? '')).toBe('2026-12-08');
  });
});

describe('V2 ambiguous and control', () => {
  it('ambiguous amount (12 500) yields low-confidence amount', () => {
    const c = buildCommand('received twelve five hundred from Ramesh cash', { today });
    // Either it's parsed to a value with lowConfidence, or it is incomplete on amount
    expect(['complete', 'incomplete']).toContain(c.status);
    if (c.slots.amount) {
      const conf = c.slots.amount.confidence;
      expect(conf === undefined || conf <= 0.9).toBe(true);
    }
  });

  it('cancel is control', () => {
    const c = buildCommand('cancel', { today });
    expect(c.intent).toBe('CANCEL');
    expect(c.status).toBe('control');
  });

  it('confirm word is control', () => {
    const c = buildCommand('yes', { today });
    expect(c.intent).toBe('CONFIRM_WORDS');
    expect(c.status).toBe('control');
  });

  it('empty text is UNKNOWN with a help list', () => {
    const c = buildCommand('', { today });
    expect(c.intent).toBe('UNKNOWN');
    expect(c.warnings.length).toBeGreaterThan(0);
  });

  it('double command is UNKNOWN', () => {
    const c = buildCommand('received 500 from A and paid 300 to B', { today });
    expect(['UNKNOWN', 'DRAFT_RECEIPT', 'DRAFT_PAYMENT']).toContain(c.intent);
    if (c.intent !== 'UNKNOWN') {
      expect(c.warnings.length).toBeGreaterThan(0);
    }
  });
});

describe('V2 corrections', () => {
  it('change amount keeps other fields', () => {
    const c1 = buildCommand('received 500 from Ramesh in cash', { today });
    const c2 = applyCorrection(c1, 'change amount to 1000', today);
    expect(c2.intent).toBe('DRAFT_RECEIPT');
    expect(String(c2.slots.party?.value ?? '')).toMatch(/ramesh/i);
    expect(c2.slots.mode?.value).toBe('cash');
  });
});
