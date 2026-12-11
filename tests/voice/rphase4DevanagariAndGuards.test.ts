import { describe, expect, it } from 'vitest';
import { normalizeDevanagariToRoman } from '../../voice-engine/src/intents/devanagari';
import { buildCommand } from '../../voice-engine/src/intents/command';
import { computePcmRms, isAudioTooQuiet, sanitizeWhisperTranscript } from '../../electron/engine/voice/whisperGuard';
import { computeAdaptiveTimeoutMs } from '../../electron/engine/voice/whisperService';

const TODAY = '2026-12-10';

describe('R-Phase 4: Devanagari transliteration & digit conversion (20 phrases)', () => {
  const devanagariCases: Array<[string, string, number?]> = [
    ['कैश बैलेंस बताओ', 'QUERY_CASH_BALANCE'],
    ['नकद कितना है', 'QUERY_CASH_BALANCE'],
    ['बैंक बैलेंस बताओ', 'QUERY_BANK_BALANCE'],
    ['पाँच हज़ार Sample Customer A से कैश मिला', 'DRAFT_RECEIPT', 500000],
    ['५००० Sample Customer A से कैश मिला', 'DRAFT_RECEIPT', 500000],
    ['डेढ़ लाख Sample Customer A से बैंक में आया', 'DRAFT_RECEIPT', 15000000],
    ['ढाई हज़ार Sample Supplier A को कैश दिया', 'DRAFT_PAYMENT', 250000],
    ['२५०० Sample Supplier A को बैंक से दिया', 'DRAFT_PAYMENT', 250000],
    ['दस हज़ार Sample Customer B से यूपीआई मिला आज', 'DRAFT_RECEIPT', 1000000],
    ['पचास हज़ार Sample Supplier A को चेक दिया', 'DRAFT_PAYMENT', 5000000],
    ['Sample Customer A का कितना बाकी है', 'QUERY_BALANCE'],
    ['Sample Customer B का हिसाब बताओ', 'QUERY_BALANCE'],
    ['आज की बिक्री बताओ', 'QUERY_SALES'],
    ['इस महीने की बिक्री', 'QUERY_SALES'],
    ['इस महीने की खरीदी', 'QUERY_PURCHASES'],
    ['जीएसटी कितना बाकी है', 'QUERY_GST_PAYABLE'],
    ['रद्द', 'CANCEL'],
    ['कैंसल', 'CANCEL'],
    ['हाँ', 'CONFIRM_WORDS'],
    ['ठीक है', 'CONFIRM_WORDS'],
  ];

  it.each(devanagariCases)('parses Devanagari "%s" -> %s', (phrase, expectedIntent, expectedPaise) => {
    const roman = normalizeDevanagariToRoman(phrase);
    expect(roman.length).toBeGreaterThan(0);
    const cmd = buildCommand(phrase, { today: TODAY });
    expect(cmd.intent).toBe(expectedIntent);
    if (expectedPaise !== undefined) {
      expect(cmd.slots.amount?.value).toBe(expectedPaise);
    }
  });
});

describe('R-Phase 4: Hallucination & silence guards + adaptive timeout', () => {
  it('rejects silent PCM buffers and accepts speech-level PCM', () => {
    const silent = Buffer.alloc(3200, 0);
    expect(computePcmRms(silent)).toBe(0);
    expect(isAudioTooQuiet(silent)).toBe(true);

    const loud = Buffer.alloc(3200);
    for (let i = 0; i < 1600; i++) {
      loud.writeInt16LE(i % 2 === 0 ? 4000 : -4000, i * 2);
    }
    expect(isAudioTooQuiet(loud)).toBe(false);
  });

  it('rejects known Whisper filler hallucinations and stray single words', () => {
    expect(sanitizeWhisperTranscript('Thank you.').rejected).toBe(true);
    expect(sanitizeWhisperTranscript('Thanks for watching!').rejected).toBe(true);
    expect(sanitizeWhisperTranscript('[BLANK_AUDIO]').rejected).toBe(true);
    expect(sanitizeWhisperTranscript('hello').rejected).toBe(true);
    expect(sanitizeWhisperTranscript('cancel').rejected).toBe(false);
    expect(sanitizeWhisperTranscript('received 5000 from Sample Customer A in cash').rejected).toBe(false);
  });

  it('scales timeout adaptively for longer audio on weak CPUs', () => {
    expect(computeAdaptiveTimeoutMs(16000 * 2 * 2)).toBe(20000);
    expect(computeAdaptiveTimeoutMs(16000 * 2 * 10)).toBe(45000);
  });
});
