// path: tests/numberWords.test.ts
import { describe, it, expect } from 'vitest';
import { parseEnglishAmount, parseEnglishNumber } from '../src/numberWords/english';
import { parseHindiAmount } from '../src/numberWords/hindi';
import { parseKannadaAmount } from '../src/numberWords/kannada';
import { parseSpokenAmount } from '../src/numberWords/index';
import { parseSpokenDate } from '../src/dates/spoken';

describe('V1 English amounts', () => {
  it('twelve thousand five hundred = 1,250,000 paise', () => {
    const r = parseEnglishAmount('twelve thousand five hundred');
    expect(r.paise).toBe(12_50_000);
  });
  it('one lakh twenty five thousand', () => {
    expect(parseEnglishAmount('one lakh twenty five thousand').paise).toBe(1_25_00_000);
  });
  it('five hundred and fifty', () => {
    expect(parseEnglishAmount('five hundred and fifty').paise).toBe(55_000);
  });
  it('a hundred', () => {
    expect(parseEnglishAmount('a hundred').paise).toBe(10_000);
  });
  it('one point five lakh', () => {
    expect(parseEnglishAmount('one point five lakh').paise).toBe(15_000_000);
  });
  it('twelve and a half thousand is unsupported', () => {
    const r = parseEnglishAmount('twelve and a half thousand');
    expect(r.paise).toBe(null);
  });
  it('12 thousand = 12000 rupees', () => {
    expect(parseEnglishAmount('12 thousand').paise).toBe(1_200_000);
  });
  it('2.5 lakh = 250000 rupees', () => {
    expect(parseEnglishAmount('2.5 lakh').paise).toBe(25_000_000);
  });
  it('12k = 12000 rupees', () => {
    expect(parseEnglishAmount('12k').paise).toBe(1_200_000);
  });
  it('confusable ten vs tin gets flagged as ambiguous', () => {
    const r = parseSpokenAmount('tin thousand');
    expect(r.lowConfidence).toBe(true);
  });
});

describe('V1 English pure numbers', () => {
  it('twenty one', () => expect(parseEnglishNumber('twenty one')).toBe(21));
  it('one two three', () => expect(parseEnglishNumber('one two three')).toBe(123));
  it('empty', () => expect(parseEnglishNumber('')).toBe(null));
});

describe('V1 Hindi amounts', () => {
  it('paanch hazaar paanch sau', () => {
    expect(parseHindiAmount('paanch hazaar paanch sau').paise).toBe(5_500 * 100);
  });
  it('saade teen hazaar', () => {
    expect(parseHindiAmount('saade teen hazaar').paise).toBe(3_500 * 100);
  });
  it('dedh lakh', () => {
    expect(parseHindiAmount('dedh lakh').paise).toBe(150_000 * 100);
  });
  it('dhai sau', () => {
    expect(parseHindiAmount('dhai sau').paise).toBe(250 * 100);
  });
  it('sava sau', () => {
    expect(parseHindiAmount('sava sau').paise).toBe(125 * 100);
  });
  it('paune do sau', () => {
    expect(parseHindiAmount('paune do sau').paise).toBe(175 * 100);
  });
});

describe('V1 Kannada amounts (UNVERIFIED words)', () => {
  it('ondu saavira (one thousand)', () => {
    const r = parseKannadaAmount('ondu saavira');
    expect(r.paise === 1000 * 100 || r.issues.includes('unverified_word:saavira')).toBe(true);
  });
});

describe('V1 mixed-language', () => {
  it('paanch thousand five hundred picks a reading', () => {
    const r = parseSpokenAmount('paanch thousand five hundred');
    expect(r.paise).not.toBe(null);
  });
  it('empty returns null with low confidence', () => {
    const r = parseSpokenAmount('');
    expect(r.paise).toBe(null);
    expect(r.lowConfidence).toBe(true);
  });
});

describe('V1 spoken dates', () => {
  const today = '2026-12-09';
  it('today', () => expect(parseSpokenDate('today', today).date).toBe(today));
  it('yesterday', () => expect(parseSpokenDate('yesterday', today).date).toBe('2026-12-08'));
  it('kal is ambiguous', () => {
    const r = parseSpokenDate('kal', today);
    expect(r.lowConfidence).toBe(true);
    expect(r.alternatives.length).toBe(2);
  });
  it('3rd November', () => {
    expect(parseSpokenDate('3rd November', today).date).toBe('2026-11-03');
  });
  it('November 3', () => {
    expect(parseSpokenDate('November 3', today).date).toBe('2026-11-03');
  });
  it('05/11/2026', () => {
    expect(parseSpokenDate('05/11/2026', today).date).toBe('2026-11-05');
  });
  it('last Friday', () => {
    const r = parseSpokenDate('last Friday', today);
    expect(r.date).not.toBe(null);
  });
});
