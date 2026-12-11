/**
 * LekhaPro: Phase P11 — Entry Chat Dialog Manager & Whisper Upgrade Tests
 */

import { describe, it, expect } from 'vitest';
import {
  INITIAL_DIALOG_STATE,
  parseJournalByWords,
  processChatTurn
} from '../voice-engine/src/chat/dialogManager';
import { buildWhisperArgs } from '../electron/engine/voice/whisperService';

describe('Phase P11: Entry Chat Dialog Manager & Whisper Kannada/Turbo Support', () => {
  it('parses "received 5000 from Sanjay in cash" into a balanced Receipt draft', () => {
    const turn = processChatTurn('received 5000 from Sanjay in cash', INITIAL_DIALOG_STATE, '2026-04-10');
    expect(turn.readyDraft).toBeDefined();
    expect(turn.readyDraft?.voucherType).toBe('Receipt');
    expect(turn.readyDraft?.amountPaise).toBe(500000);
    expect(turn.readyDraft?.lines).toEqual([
      { ledgerName: 'Cash', type: 'Dr', amountPaise: 500000 },
      { ledgerName: expect.stringMatching(/sanjay/i), type: 'Cr', amountPaise: 500000 }
    ]);
  });

  it('supports multi-turn slot filling and "change amount to 5200"', () => {
    const t1 = processChatTurn('received from Sanjay', INITIAL_DIALOG_STATE, '2026-04-10');
    expect(t1.state.awaitingSlot).toBe('amount');

    const t2 = processChatTurn('5000', t1.state, '2026-04-10');
    expect(t2.readyDraft?.amountPaise).toBe(500000);

    const t3 = processChatTurn('change amount to 5200', t2.state, '2026-04-10');
    expect(t3.readyDraft?.amountPaise).toBe(520000);
  });

  it('parses balanced Journal by words and refuses unbalanced journals', () => {
    const ok = parseJournalByWords('journal: rent 10000 debit, cash credit', '2026-04-10');
    expect(ok?.draft?.voucherType).toBe('Journal');
    expect(ok?.draft?.amountPaise).toBe(1000000);

    const bad = parseJournalByWords('journal: rent 10000 debit, cash 8000 credit', '2026-04-10');
    expect(bad?.error).toMatch(/not balanced/i);
    expect(bad?.draft).toBeUndefined();
  });

  it('handles navigation intents and Whisper Kannada (--prompt + -l kn)', () => {
    const nav = processChatTurn('open day book', INITIAL_DIALOG_STATE, '2026-04-10');
    expect(nav.navigateView).toBe('daybook');

    const args = buildWhisperArgs({
      modelPath: 'ggml-large-v3-turbo-q5_0.bin',
      wavPath: 'sample.wav',
      language: 'kn',
      prompt: 'Sanjay Traders, Cash, Receipt'
    });
    expect(args).toContain('-l');
    expect(args).toContain('kn');
    expect(args).toContain('--prompt');
  });
});
