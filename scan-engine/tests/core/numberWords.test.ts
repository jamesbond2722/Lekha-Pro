import { describe, test, expect } from 'vitest';
import { wordsToPaise, paiseToWords } from '../../src/core/numberWords.ts';

// NOTE: 1 crore = 10,000,000 rupees = 1,000,000,000 paise. The crore rows below were corrected
// (an earlier draft had one extra zero).
const GOOD: [string, string, number][] = [
  ['D8', 'Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only', 12345678],
  ['D8', 'Rupees Fifty Only', 5000],
  ['D8', 'Rupees Zero', 0],
  ['D8', 'Rupees Zero Only', 0],
  ['D8', 'Rupees Zero and Fifty Paise Only', 50],
  ['D8', 'Fifty Paise Only', 50],
  ['D8', 'Rs. Five Hundred Only', 50000],
  ['D8', 'Rs Five Hundred and Fifty Only', 55000],
  ['D8', 'Rupees One Hundred and Fifty Only', 15000],
  ['D8', 'Rupees One Hundred and Fifty Paise Only', 10050],
  ['D8', 'RUPEES TWO CRORE ONLY', 2000000000],
  ['D8', 'Rupees Twenty-One Only', 2100],
  ['D8', 'Rupees Ninety-Nine and Ninety-Nine Paise Only', 9999],
  ['D8', 'rupees  one   lakhs   only', 10000000],
  ['D8', 'Rupees Two Lakhs Fifty Thousand Only', 25000000],
  ['D8', 'Rupees Five Crores Only', 5000000000],
  ['D8', 'Rupees Nine Hundred Ninety Nine Crore Only', 999000000000],
  ['D8', 'Four Hundred and Fifty Rupees Only', 45000],
  ['D8', 'Fifty Rupees and Twenty Five Paise Only', 5025],
  ['D8', 'INR Eleven Thousand Only', 1100000],
  ['D8', 'Rupees One Thousand and Fifty Only', 105000],
  ['D8', 'Rupees One Paisa', 1],
  ['D8', 'Rupees Nineteen and One Paisa Only', 1901],
  ['D8', 'Rupees Two Hundred Thousand Only', 20000000],
  ['D8', 'Rupees Ten Crore Ten Lakh Ten Thousand Ten Only', 10101001000],  // 10,10,10,010 rupees
];

describe('wordsToPaise accepted sentences', () => {
  for (const [id, input, paise] of GOOD) {
    test(`${id} ${JSON.stringify(input)}`, () => {
      expect(wordsToPaise(input).paise).toBe(paise);
    });
  }
  test('D8 a sentence split over two lines (wrapped) still parses', () => {
    expect(wordsToPaise('Rupees One Lakh Twenty\nThree Thousand Only').paise).toBe(12300000);
  });
  test('D8 clean sentence has high confidence and no issues', () => {
    const r = wordsToPaise('Rupees Fifty Only');
    expect(r.confidence).toBeGreaterThanOrEqual(90);
    expect(r.issues).toEqual([]);
  });
  test('D8 "Hundred and Fifty Paise" is read as rupees and paise, the other reading is kept', () => {
    const r = wordsToPaise('Rupees One Hundred and Fifty Paise Only');
    expect(r.paise).toBe(10050);
    expect(r.confidence).toBeLessThanOrEqual(85);
    expect(r.alternatives.map((a) => a.paise)).toEqual([150]);
    expect(r.issues[0].code).toBe('AND_AMBIGUOUS');
  });
  test('D8 a bare "Hundred" means one hundred and is flagged', () => {
    const r = wordsToPaise('Rupees Hundred Only');
    expect(r.paise).toBe(10000);
    expect(r.issues[0].code).toBe('IMPLIED_ONE');
    expect(r.confidence).toBeLessThanOrEqual(85);
  });
  test('D8 Rupees with paise only is accepted with lower confidence', () => {
    const r = wordsToPaise('Rupees Fifty Paise Only');
    expect(r.paise).toBe(50);
    expect(r.issues[0].code).toBe('RUPEES_WITH_PAISE_ONLY');
  });
  test('D8 sentence without "Only" and with unicode spaces', () => {
    expect(wordsToPaise('Rupees\u00a0Fifty').paise).toBe(5000);
  });
});

describe('wordsToPaise spelling mistakes', () => {
  test('D8 Thosand is repaired and flagged', () => {
    const r = wordsToPaise('Rupees Five Thosand Only');
    expect(r.paise).toBe(500000);
    expect(r.issues[0].code).toBe('SPELLING_FIXED');
    expect(r.confidence).toBeLessThanOrEqual(70);
  });
  test('D8 fourty and ninty are repaired', () => {
    expect(wordsToPaise('Rupees Fourty Only').paise).toBe(4000);
    expect(wordsToPaise('Rupees Ninty Only').paise).toBe(9000);
  });
  test('D8 two repairs lower the confidence further', () => {
    const r = wordsToPaise('Rupees Fourty Thosand Only');
    expect(r.paise).toBe(4000000);
    expect(r.issues.map((i) => i.code)).toEqual(['SPELLING_FIXED', 'SPELLING_FIXED']);
    expect(r.confidence).toBeLessThan(70);
  });
  test('D8 a mistake in a short word is not guessed', () => {
    const r = wordsToPaise('Rupees Fiv Only');
    expect(r.paise).toBeNull();
    expect(r.issues[0].code).toBe('UNKNOWN_WORD');
  });
  test('D8 a mistake two letters away is not guessed', () => {
    expect(wordsToPaise('Rupees Thosnd Only').paise).toBeNull();
  });
});

describe('wordsToPaise refusals (never ignore unknown words)', () => {
  const BAD: [string, string, string][] = [
    ['D8', '', 'EMPTY'],
    ['D8', '   ', 'EMPTY'],
    ['D8', 'Rupees Only', 'NO_NUMBER'],
    ['D8', 'Rupees', 'NO_NUMBER'],
    ['D8', 'Rupees Fifty Banana Only', 'UNKNOWN_WORD'],
    ['D8', 'Rupees 1500 Only', 'UNKNOWN_WORD'],
    ['D8', 'Rupees Fifty Only Extra', 'TRAILING_WORDS'],
    ['D8', 'Rupees Fifty Paise Fifty', 'TRAILING_WORDS'],
    ['D8', 'Fifty Rupees Fifty Only', 'TRAILING_WORDS'],
    ['D8', 'Rupees Fifty Fifty Only', 'BAD_ORDER'],
    ['D8', 'Rupees One Two Only', 'BAD_ORDER'],
    ['D8', 'Rupees Twenty Ten Only', 'BAD_ORDER'],
    ['D8', 'Rupees Zero Five Only', 'BAD_ORDER'],
    ['D8', 'Rupees One Hundred Hundred Only', 'BAD_ORDER'],
    ['D8', 'Rupees Fifty Lakh Lakh Only', 'BAD_ORDER'],
    ['D8', 'Rupees One Thousand Crore Only', 'BAD_ORDER'],
    ['D8', 'Rupees Five Hundred Lakh Only', 'TOO_BIG'],
    ['D8', 'Rupees Fifty Rupees Only', 'DUPLICATE_UNIT'],
    ['D8', 'Rupees Fifty Paise Ten Paise', 'TRAILING_WORDS'],
    ['D8', 'Rupees Fifty Paise Paise', 'DUPLICATE_UNIT'],
    ['D8', 'Rupees Fifty and Only', 'BAD_AND'],
    ['D8', 'Rupees Five and Six Only', 'BAD_AND'],
    ['D8', 'Rupees Fifty and Hundred Paise Only', 'PAISE_RANGE'],
    ['D8', 'Fifty Rupees and Paise Only', 'NO_NUMBER'],
    ['D8', 'Paise Fifty Rupees', 'TRAILING_WORDS'],
    ['D8', 'Fifty Paise Rupees', 'BAD_ORDER'],
  ];
  for (const [id, input, code] of BAD) {
    test(`${id} ${JSON.stringify(input)} -> ${code}`, () => {
      const r = wordsToPaise(input);
      expect(r.paise).toBeNull();
      expect(r.confidence).toBe(0);
      expect(r.issues[0].code).toBe(code);
    });
  }
  test('D8 non-Latin words are unknown, not ignored', () => {
    expect(wordsToPaise('रुपये पचास').issues[0].code).toBe('UNKNOWN_WORD');
  });
  test('D8 a very long junk sentence is refused quickly', () => {
    const r = wordsToPaise('Rupees ' + 'Fifty '.repeat(20000) + 'Only');
    expect(r.paise).toBeNull();
    expect(r.issues[0].code).toBe('BAD_ORDER');
  });
});

describe('paiseToWords', () => {
  const T: [number, string][] = [
    [12345678, 'Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only'],
    [5000, 'Rupees Fifty Only'],
    [0, 'Rupees Zero Only'],
    [1, 'Rupees Zero and One Paisa Only'],
    [50, 'Rupees Zero and Fifty Paise Only'],
    [100, 'Rupees One Only'],
    [10050, 'Rupees One Hundred and Fifty Paise Only'],
    [2000000000, 'Rupees Two Crore Only'],
    [999000000000, 'Rupees Nine Hundred Ninety Nine Crore Only'],
    [999999999999, 'Rupees Nine Hundred Ninety Nine Crore Ninety Nine Lakh Ninety Nine Thousand Nine Hundred Ninety Nine and Ninety Nine Paise Only'],
    [1000000, 'Rupees Ten Thousand Only'],
    [2100, 'Rupees Twenty One Only'],
  ];
  for (const [p, s] of T) {
    test(`D8 ${p} -> ${s}`, () => {
      expect(paiseToWords(p)).toBe(s);
    });
  }
  test('D8 refuses negative, fractional, NaN and 1,000 crore or more', () => {
    for (const bad of [-1, 1.5, NaN, Infinity, 1000000000000, Number.MAX_SAFE_INTEGER + 2]) {
      expect(() => paiseToWords(bad)).toThrow(RangeError);
    }
  });
  test('D8 wordsToPaise refuses 1,000 crore and above', () => {
    const r = wordsToPaise('Rupees One Thousand Crore Only');
    expect(r.paise).toBeNull();
  });
});

describe('round trip', () => {
  function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  test('D8 paiseToWords then wordsToPaise returns the same value for 200 seeded values', () => {
    const rnd = mulberry32(20261209);
    const values: number[] = [0, 1, 9, 10, 19, 20, 99, 100, 101, 150, 9999, 10000, 99999, 100000, 100001,
      999999, 1000000, 99999999, 100000000, 999999999, 1000000000, 999999999999];
    while (values.length < 200) {
      const hi = Math.floor(rnd() * 1000000);
      const lo = Math.floor(rnd() * 1000000);
      const digits = 1 + Math.floor(rnd() * 12);
      values.push((hi * 1000000 + lo) % 10 ** digits);
    }
    expect(values.length).toBe(200);
    for (const v of values) {
      const words = paiseToWords(v);
      const r = wordsToPaise(words);
      expect(r.paise, words).toBe(v);
      expect(r.confidence, words).toBeGreaterThanOrEqual(80);
    }
  });
  test('D8 every value from 0 to 2000 and every rupee amount with 1 and 99 paise round-trips', () => {
    for (let v = 0; v <= 2000; v++) expect(wordsToPaise(paiseToWords(v)).paise).toBe(v);
    for (const r of [1, 10, 20, 99, 100, 101, 1000, 1001, 100000, 10000000]) {
      for (const p of [1, 50, 99]) expect(wordsToPaise(paiseToWords(r * 100 + p)).paise).toBe(r * 100 + p);
    }
  });
});
