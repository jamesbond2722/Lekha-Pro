// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const svc = vi.hoisted(() => ({ executeVoiceQuery: vi.fn(), fetchVoiceContext: vi.fn() }));
const eng = vi.hoisted(() => ({ buildCommand: vi.fn(), matchSpokenParty: vi.fn(), buildConfirmCard: vi.fn(), checkSafety: vi.fn() }));

vi.mock('../../src/services/scanAndVoiceService', () => svc);
vi.mock('../../voice-engine/src/intents/command', () => ({ buildCommand: eng.buildCommand }));
vi.mock('../../voice-engine/src/entities/matchLedger', () => ({ matchSpokenParty: eng.matchSpokenParty }));
vi.mock('../../voice-engine/src/confirmCard/confirmCard', () => ({ buildConfirmCard: eng.buildConfirmCard }));
vi.mock('../../voice-engine/src/confirmCard/safety', () => ({ checkSafety: eng.checkSafety }));

import { useVoiceAssistant } from '../../src/components/voice/useVoiceAssistant';

const ledgers = [{ id: 'l1', name: 'Sample Customer A', groupName: 'Sundry Debtors' }];
const parsed = (intent: string, party?: string, extra: Record<string, unknown> = {}) => ({
  intent, original: 'x', status: 'complete', missing: [], warnings: [], language: 'en', confidence: 1,
  slots: party ? { party: { value: party, confidence: 1, raw: party } } : {}, ...extra,
});
const found = { best: { ledgerId: 'l1' }, candidates: [], needsChoice: false, issues: [] };
const notFound = { best: null, candidates: [], needsChoice: false, issues: [] };

function setup() {
  const openVoucherModal = vi.fn();
  const hook = renderHook(() => useVoiceAssistant({ currentDate: '2026-12-10', ledgers, openVoucherModal }));
  return { openVoucherModal, ...hook };
}

beforeEach(() => {
  vi.clearAllMocks();
  svc.fetchVoiceContext.mockResolvedValue({ ledgers: [{ id: 'l1', name: 'Sample Customer A', groupName: 'Sundry Debtors' }] });
  eng.checkSafety.mockReturnValue({ ok: true });
});

describe('useVoiceAssistant', () => {
  it('query success shows the answer', async () => {
    eng.buildCommand.mockReturnValue(parsed('QUERY_CASH_BALANCE'));
    eng.matchSpokenParty.mockReturnValue(notFound);
    svc.executeVoiceQuery.mockResolvedValue({ amountPaise: 12345600, label: 'Cash-in-Hand' });
    const { result } = setup();
    await act(async () => { await result.current.submit('what is the cash balance'); });
    expect(result.current.status).toBe('answer');
    expect(result.current.answer?.fullText).toBe('Cash balance as on 10-12-2026: \u20B91,23,456.00 Dr');
  });

  it('party not found shows a plain error', async () => {
    eng.buildCommand.mockReturnValue(parsed('QUERY_BALANCE', 'Mohan'));
    eng.matchSpokenParty.mockReturnValue(notFound);
    const { result } = setup();
    await act(async () => { await result.current.submit('balance of Mohan'); });
    expect(result.current.status).toBe('error');
    expect(result.current.error?.message).toContain("I could not find a ledger called 'Mohan'");
    expect(svc.executeVoiceQuery).not.toHaveBeenCalled();
  });

  it('service error is shown, not hidden', async () => {
    eng.buildCommand.mockReturnValue(parsed('QUERY_CASH_BALANCE'));
    eng.matchSpokenParty.mockReturnValue(notFound);
    svc.executeVoiceQuery.mockRejectedValue(new Error('Database is not ready'));
    const { result } = setup();
    await act(async () => { await result.current.submit('cash balance'); });
    expect(result.current.status).toBe('error');
    expect(result.current.error?.message).toContain('Database is not ready');
  });

  it('context load failure shows a notice', async () => {
    svc.fetchVoiceContext.mockRejectedValue(new Error('Database is not ready'));
    const { result } = setup();
    await waitFor(() => expect(result.current.contextNotice).toContain('Database is not ready'));
  });

  it('receipt flow: confirm card, safety gate, then opens the voucher draft only', async () => {
    eng.buildCommand.mockReturnValue(parsed('DRAFT_RECEIPT', 'Sample Customer A'));
    eng.matchSpokenParty.mockReturnValue(found);
    eng.buildConfirmCard.mockReturnValue({ voucherType: 'Receipt', partyName: 'Sample Customer A', amountPaise: 500000, canPost: true, blocks: [] });
    eng.checkSafety.mockReturnValue({ ok: false });
    const { result, openVoucherModal } = setup();
    await act(async () => { await result.current.submit('received 5000 from Sample Customer A in cash today'); });
    expect(result.current.status).toBe('confirm');
    expect(result.current.safetyOk).toBe(false);
    act(() => result.current.openDraft());
    expect(openVoucherModal).not.toHaveBeenCalled();

    eng.checkSafety.mockReturnValue({ ok: true });
    act(() => result.current.setTypedConfirm('5000'));
    act(() => result.current.openDraft());
    expect(openVoucherModal).toHaveBeenCalledWith('Receipt', undefined, { partyLedgerId: 'l1' });
    expect(eng.checkSafety).toHaveBeenLastCalledWith(expect.objectContaining({ typedAmountConfirmation: 500000 }));
  });

  it('example chip fills the box and runs; clear resets', async () => {
    eng.buildCommand.mockReturnValue(parsed('QUERY_CASH_BALANCE'));
    eng.matchSpokenParty.mockReturnValue(notFound);
    svc.executeVoiceQuery.mockResolvedValue({ amountPaise: 100, label: 'Cash-in-Hand' });
    const { result } = setup();
    await act(async () => { result.current.runExample('what is the cash balance'); });
    await waitFor(() => expect(result.current.status).toBe('answer'));
    expect(result.current.inputText).toBe('what is the cash balance');
    act(() => result.current.clear());
    expect(result.current.status).toBe('idle');
    expect(result.current.inputText).toBe('');
  });
});
