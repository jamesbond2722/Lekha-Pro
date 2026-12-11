import { describe, expect, it, vi } from 'vitest';
import { runVoiceCommand, type RunnerDeps } from '../../src/components/voice/voiceRunner';

const refs = [
  { id: 'l1', name: 'Sample Customer A', groupName: 'Sundry Debtors' },
  { id: 'l2', name: 'Sample Supplier A Stores', groupName: 'Sundry Creditors' },
];
const NO_MATCH = { best: null, candidates: [], needsChoice: false, issues: [] };

function cmd(intent: string, party?: string, extra: Record<string, unknown> = {}) {
  return {
    intent, original: 'x', status: 'complete', missing: [], warnings: [], language: 'en', confidence: 1,
    slots: party ? { party: { value: party, confidence: 1, raw: party } } : {},
    ...extra,
  } as any;
}

function deps(parsed: any, over: Partial<RunnerDeps> = {}): RunnerDeps {
  return {
    today: '2026-12-10',
    refs,
    parse: () => parsed,
    matchParty: (text: string) => (text.toLowerCase().startsWith('sample customer a')
      ? ({ best: { ledgerId: 'l1' }, candidates: [], needsChoice: false, issues: [] } as any)
      : (NO_MATCH as any)),
    buildCard: () => ({ voucherType: 'Receipt', partyName: 'Sample Customer A', amountPaise: 500000, canPost: true, blocks: [] } as any),
    runQuery: vi.fn().mockResolvedValue({ amountPaise: 12345600, label: 'Cash-in-Hand' }),
    ...over,
  };
}

describe('runVoiceCommand', () => {
  it('answers a cash balance question', async () => {
    const d = deps(cmd('QUERY_CASH_BALANCE'));
    const out: any = await runVoiceCommand('what is the cash balance', d);
    expect(out.kind).toBe('answer');
    expect(out.fullText).toBe('Cash balance as on 10-12-2026: \u20B91,23,456.00 Dr');
    expect(d.runQuery).toHaveBeenCalledWith({ intent: 'QUERY_CASH_BALANCE', partyLedgerId: undefined, asOfDate: '2026-12-10' });
  });

  it('answers a party balance using the matched ledger id', async () => {
    const d = deps(cmd('QUERY_BALANCE', 'Sample Customer A'), { runQuery: vi.fn().mockResolvedValue({ amountPaise: -25000, label: 'Sample Customer A' }) });
    const out: any = await runVoiceCommand('how much does Sample Customer A owe', d);
    expect(out.fullText).toBe('Sample Customer A balance as on 10-12-2026: \u20B9250.00 Cr');
    expect(d.runQuery).toHaveBeenCalledWith({ intent: 'QUERY_BALANCE', partyLedgerId: 'l1', asOfDate: '2026-12-10' });
  });

  it('says plainly when the party is not found and suggests names', async () => {
    const d = deps(cmd('QUERY_BALANCE', 'Sample Supplier A'));
    const out: any = await runVoiceCommand('balance of Sample Supplier A', d);
    expect(out.kind).toBe('error');
    expect(out.message).toBe("I could not find a ledger called 'Sample Supplier A'. Did you mean: Sample Supplier A Stores?");
    expect(d.runQuery).not.toHaveBeenCalled();
  });

  it('asks for a party instead of showing a false zero', async () => {
    const d = deps(cmd('QUERY_OUTSTANDING'));
    const out: any = await runVoiceCommand('outstanding', d);
    expect(out.kind).toBe('error');
    expect(d.runQuery).not.toHaveBeenCalled();
  });

  it('shows the service error instead of hiding it', async () => {
    const d = deps(cmd('QUERY_CASH_BALANCE'), { runQuery: vi.fn().mockRejectedValue(new Error('Database is not ready')) });
    const out: any = await runVoiceCommand('cash balance', d);
    expect(out).toEqual({ kind: 'error', message: 'Something went wrong: Database is not ready', hints: [] });
  });

  it('builds a confirmation card for a receipt and does not query', async () => {
    const d = deps(cmd('DRAFT_RECEIPT', 'Sample Customer A'));
    const out: any = await runVoiceCommand('received 5000 from Sample Customer A in cash today', d);
    expect(out.kind).toBe('confirm');
    expect(out.card.voucherType).toBe('Receipt');
    expect(d.runQuery).not.toHaveBeenCalled();
  });

  it('refuses a receipt for an unknown party', async () => {
    const out: any = await runVoiceCommand('received 5000 from Mohan', deps(cmd('DRAFT_RECEIPT', 'Mohan')));
    expect(out.kind).toBe('error');
    expect(out.message).toContain("'Mohan'");
  });

  it('asks for the missing amount', async () => {
    const out: any = await runVoiceCommand('received from Sample Customer A', deps(cmd('DRAFT_RECEIPT', 'Sample Customer A', { status: 'incomplete', missing: ['amount'] })));
    expect(out.kind).toBe('error');
    expect(out.message).toContain('amount');
  });

  it('reports an unknown command and an empty box', async () => {
    const unknown: any = await runVoiceCommand('blah', deps(cmd('UNKNOWN', undefined, { status: 'unknown', warnings: ['Not sure what you meant.', 'hint one'] })));
    expect(unknown.kind).toBe('error');
    expect(unknown.hints).toEqual(['hint one']);
    const empty: any = await runVoiceCommand('   ', deps(cmd('QUERY_CASH_BALANCE')));
    expect(empty.kind).toBe('error');
  });

  it('cancel clears', async () => {
    const out: any = await runVoiceCommand('cancel', deps(cmd('CANCEL', undefined, { status: 'control' })));
    expect(out.kind).toBe('cleared');
  });
});
