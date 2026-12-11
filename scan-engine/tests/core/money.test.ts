import { describe, test, expect } from 'vitest';
import {
  parseMoney, formatPaise, formatPaiseWestern, repairNumericOcr,
} from '../../src/core/money.ts';

// [coverage id, input, expected paise]
const GOOD: [string, string, number][] = [
  ['D1', '1,23,456.78', 12345678],
  ['D1', '1,00,000', 10000000],
  ['D1', '12,34,567.00', 123456700],
  ['D1', '1,23,45,678', 1234567800],
  ['D2', '123,456.78', 12345678],
  ['D2', '123456.78', 12345678],
  ['D2', '123456', 12345600],
  ['D2', '1,234', 123400],
  ['D2', '1200.5', 120050],
  ['D2', '0.00', 0],
  ['D2', '0', 0],
  ['D2', '.50', 50],
  ['D2', '12.', 1200],
  ['D2', '007.05', 705],
  ['D2', '12.5000', 1250],
  ['D3', 'Rs. 1,200/-', 120000],
  ['D3', 'Rs.1,200', 120000],
  ['D3', '₹1200', 120000],
  ['D3', '₹ 1,200.00', 120000],
  ['D3', 'INR 1200.00', 120000],
  ['D3', 'INR1200', 120000],
  ['D3', '1200 Rs', 120000],
  ['D3', 'Rupees 1,200.50', 120050],
  ['D3', '1200.00/-', 120000],
  ['D3', '  Rs. 1,200.00 /-  ', 120000],
  ['D1', '१२३.४५', 12345],
  ['D2', '90071992547409.91', 9007199254740991],
];

describe('parseMoney accepted forms', () => {
  for (const [id, input, paise] of GOOD) {
    test(`${id} parses ${JSON.stringify(input)}`, () => {
      const r = parseMoney(input);
      expect(r.paise).toBe(paise);
    });
  }
  test('D1 valid Indian grouping has high confidence', () => {
    expect(parseMoney('1,23,45,678').confidence).toBeGreaterThanOrEqual(90);
  });
  test('D1 wrong grouping is accepted with low confidence and an issue', () => {
    const r = parseMoney('1,2345,678');
    expect(r.paise).toBe(1234567800);
    expect(r.confidence).toBeLessThanOrEqual(40);
    expect(r.issues[0].code).toBe('ODD_GROUPING');
  });
  test('D1 dot grouping is accepted with low confidence', () => {
    const r = parseMoney('1.234.567');
    expect(r.paise).toBe(123456700);
    expect(r.confidence).toBeLessThanOrEqual(50);
  });
});

describe('parseMoney signs', () => {
  test('D4 brackets are negative', () => {
    const r = parseMoney('(1,200.00)');
    expect(r.paise).toBe(-120000);
    expect(r.sign).toBe(-1);
  });
  test('D4 leading minus', () => {
    expect(parseMoney('-1200').paise).toBe(-120000);
  });
  test('D4 unicode minus', () => {
    expect(parseMoney('−1200.50').paise).toBe(-120050);
  });
  test('D4 trailing minus', () => {
    expect(parseMoney('1200-').paise).toBe(-120000);
  });
  test('D4 trailing Cr keeps value and records the side', () => {
    const r = parseMoney('1,200.00 Cr');
    expect(r.paise).toBe(120000);
    expect(r.side).toBe('Cr');
  });
  test('D4 trailing Dr', () => {
    const r = parseMoney('1,200.00Dr');
    expect(r.paise).toBe(120000);
    expect(r.side).toBe('Dr');
  });
  test('D4 brackets and Cr together', () => {
    const r = parseMoney('(1,200.00) Cr');
    expect(r.paise).toBe(-120000);
    expect(r.side).toBe('Cr');
  });
  test('D4 negative zero is plain zero', () => {
    expect(Object.is(parseMoney('-0.00').paise, 0)).toBe(true);
  });
  test('D4 double negative is refused', () => {
    const r = parseMoney('--5');
    expect(r.paise).toBeNull();
    expect(r.issues[0].code).toBe('DOUBLE_NEGATIVE');
  });
});

describe('parseMoney refusals (unsure means null)', () => {
  const BAD: [string, string, string][] = [
    ['D2', '', 'EMPTY'],
    ['D2', '   ', 'EMPTY'],
    ['D3', '₹', 'EMPTY'],
    ['D2', 'abc', 'NOT_A_NUMBER'],
    ['D2', '---', 'NOT_A_NUMBER'],
    ['D2', '.', 'NOT_A_NUMBER'],
    ['D12', '12 34', 'INVALID_FORMAT'],
    ['D12', '98765 43210', 'INVALID_FORMAT'],
    ['D2', '12.34.56,78.90', 'INVALID_FORMAT'],
    ['D2', '1,,200', 'INVALID_FORMAT'],
    ['D2', '99999999999999999999', 'OVERFLOW'],
    ['D2', '90071992547409.92', 'OVERFLOW'],
    ['D2', '12.3456', 'TOO_MANY_DECIMALS'],
  ];
  for (const [id, input, code] of BAD) {
    test(`${id} refuses ${JSON.stringify(input)} with ${code}`, () => {
      const r = parseMoney(input);
      expect(r.paise).toBeNull();
      expect(r.issues[0].code).toBe(code);
    });
  }
  test('D2 12.500 is ambiguous and keeps both readings', () => {
    const r = parseMoney('12.500');
    expect(r.paise).toBeNull();
    expect(r.issues[0].code).toBe('AMBIGUOUS_DECIMALS');
    const values = r.alternatives.map((a) => a.paise);
    expect(values).toContain(1250);
    expect(values).toContain(1250000);
  });
  test('D2 12.345 is ambiguous, thousands reading kept', () => {
    const r = parseMoney('12.345');
    expect(r.paise).toBeNull();
    expect(r.alternatives.map((a) => a.paise)).toEqual([1234500]);
  });
  test('D6 12,50 is ambiguous (decimal comma or typo)', () => {
    const r = parseMoney('12,50');
    expect(r.paise).toBeNull();
    expect(r.issues[0].code).toBe('AMBIGUOUS_COMMA');
    expect(r.alternatives[0].paise).toBe(1250);
  });
  test('D6 negative ambiguous alternatives carry the sign', () => {
    const r = parseMoney('-12,50');
    expect(r.alternatives[0].paise).toBe(-1250);
  });
});

describe('parseMoney swapped separators', () => {
  test('D6 1.234,50 is read as 1234.50 with lower confidence and an issue', () => {
    const r = parseMoney('1.234,50');
    expect(r.paise).toBe(123450);
    expect(r.confidence).toBeLessThan(90);
    expect(r.issues[0].code).toBe('SWAPPED_SEPARATORS');
  });
  test('D6 1.23.456,78 swapped Indian style', () => {
    expect(parseMoney('1.23.456,78').paise).toBe(12345678);
  });
  test('D6 standard reading has no swap issue', () => {
    expect(parseMoney('1,234.50').issues).toEqual([]);
  });
});

describe('parseMoney decimal point lost', () => {
  test('D7 12345 is read as 12345 rupees and no guess is added', () => {
    const r = parseMoney('12345');
    expect(r.paise).toBe(1234500);
    expect(r.alternatives).toEqual([]);
  });
});

describe('formatPaise', () => {
  test('Indian grouping', () => {
    expect(formatPaise(12345678)).toBe('1,23,456.78');
    expect(formatPaise(0)).toBe('0.00');
    expect(formatPaise(5)).toBe('0.05');
    expect(formatPaise(99999)).toBe('999.99');
    expect(formatPaise(100000)).toBe('1,000.00');
    expect(formatPaise(100000000)).toBe('10,00,000.00');
    expect(formatPaise(-12345678)).toBe('-1,23,456.78');
  });
  test('Western grouping', () => {
    expect(formatPaiseWestern(12345678)).toBe('123,456.78');
    expect(formatPaiseWestern(100)).toBe('1.00');
    expect(formatPaiseWestern(-100000)).toBe('-1,000.00');
  });
  test('refuses non-integers and unsafe numbers', () => {
    expect(() => formatPaise(1.5)).toThrow();
    expect(() => formatPaise(NaN)).toThrow();
    expect(() => formatPaise(Number.MAX_SAFE_INTEGER + 2)).toThrow();
  });
  test('round trip for 300 seeded values (format then parse)', () => {
    let a = 12345;
    const rnd = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    for (let i = 0; i < 300; i++) {
      const digits = 1 + Math.floor(rnd() * 13);
      const v = Math.floor(rnd() * Math.pow(10, digits)) * (rnd() < 0.2 ? -1 : 1);
      expect(parseMoney(formatPaise(v)).paise).toBe(v === 0 ? 0 : v);
      expect(parseMoney(formatPaiseWestern(v)).paise).toBe(v === 0 ? 0 : v);
    }
  });
});

describe('repairNumericOcr', () => {
  test('D5 O to 0 inside an amount', () => {
    const r = repairNumericOcr('1O,OOO.OO');
    expect(r.text).toBe('10,000.00');
    expect(r.repairs).toHaveLength(6);
  });
  test('D5 l and I to 1', () => {
    expect(repairNumericOcr('l25').text).toBe('125');
    expect(repairNumericOcr('2I0').text).toBe('210');
  });
  test('D5 S to 5, B to 8, Z to 2', () => {
    expect(repairNumericOcr('S0').text).toBe('50');
    expect(repairNumericOcr('1B0').text).toBe('180');
    expect(repairNumericOcr('Z5').text).toBe('25');
  });
  test('D5 keeps a record of each change', () => {
    const r = repairNumericOcr('1O0');
    expect(r.repairs).toEqual([{ index: 1, from: 'O', to: '0' }]);
  });
  test('D5 words are never changed', () => {
    expect(repairNumericOcr('Hello').text).toBe('Hello');
    expect(repairNumericOcr('BOSS').repairs).toEqual([]);
  });
  test('D5 a letter that is not a look-alike blocks the repair', () => {
    expect(repairNumericOcr('1Q0').text).toBe('1Q0');
    expect(repairNumericOcr('1O0x').text).toBe('1O0x');
  });
  test('D5 no real digit at all means no repair', () => {
    expect(repairNumericOcr('O').text).toBe('O');
    expect(repairNumericOcr('SB').repairs).toEqual([]);
  });
  test('D5 a clean number is untouched', () => {
    const r = repairNumericOcr('1,200.00');
    expect(r.text).toBe('1,200.00');
    expect(r.repairs).toEqual([]);
  });
  test('D5 repaired text then parses', () => {
    expect(parseMoney(repairNumericOcr('1,2OO.OO').text).paise).toBe(120000);
  });
  test('D5 empty string', () => {
    expect(repairNumericOcr('').text).toBe('');
  });
});
