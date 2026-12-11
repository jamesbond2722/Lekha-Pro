import { describe, test, expect } from 'vitest';
import { fmtBp, fmtDate, fmtMoney, fmtQty, fmtRate } from '../../src/fixtures/format.ts';
import { parseMoney } from '../../src/core/money.ts';
import { parseQtyMilli, parseRateBp } from '../../src/core/qty.ts';
import { parseDate } from '../../src/core/dates.ts';
import type { DateFormat } from '../../src/fixtures/style.ts';
import { Rng } from '../../src/fixtures/random.ts';

const HINT = { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09' };

describe('fmtMoney', () => {
  test('D1 Indian grouping', () => { expect(fmtMoney(12345678, 'indian')).toBe('1,23,456.78'); expect(fmtMoney(5, 'indian')).toBe('0.05'); expect(fmtMoney(0, 'indian')).toBe('0.00'); });
  test('D2 plain, no grouping', () => { expect(fmtMoney(12345678, 'plain')).toBe('123456.78'); expect(fmtMoney(5, 'plain')).toBe('0.05'); expect(fmtMoney(100, 'plain')).toBe('1.00'); });
  test('D4 negative', () => { expect(fmtMoney(-12345, 'indian')).toBe('-123.45'); expect(fmtMoney(-5, 'plain')).toBe('-0.05'); });
  test('round trip through parseMoney for 300 seeded values, both formats', () => {
    const r = new Rng(11);
    for (let i = 0; i < 300; i++) {
      const p = r.int(-99999999, 99999999);
      for (const f of ['indian', 'plain'] as const) expect(parseMoney(fmtMoney(p, f)).paise).toBe(p);
    }
  });
});
describe('fmtQty / fmtBp', () => {
  test('C5 quantities', () => {
    expect(fmtQty(10000, false)).toBe('10'); expect(fmtQty(10000, true)).toBe('10.00'); expect(fmtQty(2250, false)).toBe('2.25');
    expect(fmtQty(2250, true)).toBe('2.250'); expect(fmtQty(500, false)).toBe('0.5'); expect(fmtQty(-1000, false)).toBe('-1');
  });
  test('quantity round trip through parseQtyMilli', () => {
    const r = new Rng(5);
    for (let i = 0; i < 300; i++) { const q = r.int(1, 99999999); for (const d of [true, false]) expect(parseQtyMilli(fmtQty(q, d)).qtyMilli).toBe(q); }
  });
  test('basis points', () => { expect(fmtBp(1800)).toBe('18'); expect(fmtBp(250)).toBe('2.5'); expect(fmtBp(25)).toBe('0.25'); expect(fmtBp(0)).toBe('0'); });
  test('rate with and without percent sign round-trips', () => {
    for (const bp of [0, 25, 250, 500, 900, 1200, 1800, 2800]) {
      expect(parseRateBp(fmtRate(bp, { percentSign: true })).bp).toBe(bp); expect(parseRateBp(fmtRate(bp, { percentSign: false })).bp).toBe(bp);
    }
  });
});
describe('fmtDate', () => {
  test('D9 every format', () => {
    const f = (x: DateFormat) => fmtDate('2026-11-05', x);
    expect(f('slash')).toBe('05/11/2026'); expect(f('dashShort')).toBe('05-11-26'); expect(f('dotted')).toBe('05.11.26');
    expect(f('monShort')).toBe('5-Nov-26'); expect(f('long')).toBe('5 Nov 2026'); expect(f('ordinal')).toBe('5th November 2026'); expect(f('iso')).toBe('2026-11-05');
  });
  test('ordinal endings 1st 2nd 3rd 11th 12th 13th 21st 22nd 23rd', () => {
    const want: Record<string, string> = { '01': '1st', '02': '2nd', '03': '3rd', '11': '11th', '12': '12th', '13': '13th', '21': '21st', '22': '22nd', '23': '23rd', '24': '24th' };
    for (const [d, w] of Object.entries(want)) expect(fmtDate(`2026-10-${d}`, 'ordinal').startsWith(w + ' ')).toBe(true);
  });
  test('every format is read back by parseDate (as the date or as one of the readings)', () => {
    const fmts: DateFormat[] = ['slash', 'dashShort', 'dotted', 'monShort', 'long', 'ordinal', 'iso'];
    for (const day of ['2026-04-01', '2026-06-13', '2026-11-05', '2026-12-01', '2026-09-30']) for (const f of fmts) {
      const p = parseDate(fmtDate(day, f), HINT);
      const all = [p.date, ...p.alternatives.map((a) => a.date)];
      expect(all).toContain(day);
    }
  });
  test('bad input throws', () => { expect(() => fmtDate('nope', 'slash')).toThrow(); });
});
