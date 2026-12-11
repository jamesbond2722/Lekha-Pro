import { describe, test, expect } from 'vitest';
import { parseQtyMilli, parseRateBp } from '../../src/core/qty.ts';

describe('parseQtyMilli', () => {
  const GOOD: [string, string, number][] = [
    ['C5', '10', 10000],
    ['C5', '2.250', 2250],
    ['C5', '0.5', 500],
    ['C5', '.5', 500],
    ['C5', '1,000.000', 1000000],
    ['C5', '1,000', 1000000],
    ['C5', '1,00,000', 100000000],
    ['C5', '0', 0],
    ['C5', '0.001', 1],
    ['C5', '12.', 12000],
    ['C5', '१२', 12000],
  ];
  for (const [id, input, milli] of GOOD) {
    test(`${id} parses ${JSON.stringify(input)}`, () => {
      expect(parseQtyMilli(input).qtyMilli).toBe(milli);
    });
  }
  test('C14 joined quantity and unit', () => {
    const r = parseQtyMilli('10 NOS');
    expect(r.qtyMilli).toBe(10000);
    expect(r.unit).toBe('NOS');
  });
  test('C14 unit glued to the number and lower case with a full stop', () => {
    const r = parseQtyMilli('2.5kg');
    expect(r.qtyMilli).toBe(2500);
    expect(r.unit).toBe('KG');
    expect(parseQtyMilli('10 Nos.').unit).toBe('NOS');
  });
  test('C4 unit with inner dot', () => {
    expect(parseQtyMilli('5 Sq.Ft').unit).toBe('SQ.FT');
  });
  test('C5 more than 3 decimals rounds half-up and is flagged', () => {
    const up = parseQtyMilli('1.2345');
    expect(up.qtyMilli).toBe(1235);
    expect(up.issues[0].code).toBe('ROUNDED');
    expect(parseQtyMilli('1.2344').qtyMilli).toBe(1234);
  });
  test('C5 extra zero decimals are not flagged', () => {
    const r = parseQtyMilli('2.2500');
    expect(r.qtyMilli).toBe(2250);
    expect(r.issues).toEqual([]);
  });
  test('C9 negative quantities keep the sign', () => {
    expect(parseQtyMilli('-2').qtyMilli).toBe(-2000);
    expect(parseQtyMilli('(3.5)').qtyMilli).toBe(-3500);
  });
  test('C5 decimal comma is read with a warning', () => {
    const r = parseQtyMilli('2,5');
    expect(r.qtyMilli).toBe(2500);
    expect(r.confidence).toBeLessThanOrEqual(50);
  });
  test('C2 text in a quantity cell is refused', () => {
    expect(parseQtyMilli('Bolt 12 mm').qtyMilli).toBeNull();
    expect(parseQtyMilli('10 x 5').qtyMilli).toBeNull();
  });
  test('refuses empty, symbols and huge values', () => {
    expect(parseQtyMilli('').qtyMilli).toBeNull();
    expect(parseQtyMilli('---').qtyMilli).toBeNull();
    expect(parseQtyMilli('99999999999999999999').qtyMilli).toBeNull();
    expect(parseQtyMilli('1.2.3').qtyMilli).toBeNull();
  });
  test('C10 NOS-only text is not a quantity', () => {
    expect(parseQtyMilli('NOS').qtyMilli).toBeNull();
  });
});

describe('parseRateBp', () => {
  const GOOD: [string, string, number][] = [
    ['B1', '18%', 1800],
    ['B1', '2.5 %', 250],
    ['B1', '0.25%', 25],
    ['B1', '9', 900],
    ['B1', '9.00', 900],
    ['B1', '0', 0],
    ['B5', '0%', 0],
    ['B1', '28.0%', 2800],
    ['B1', '12.50', 1250],
    ['B1', '+5%', 500],
    ['B1', '100%', 10000],
  ];
  for (const [id, input, bp] of GOOD) {
    test(`${id} parses ${JSON.stringify(input)}`, () => {
      expect(parseRateBp(input).bp).toBe(bp);
    });
  }
  test('decimal comma is read with a warning', () => {
    const r = parseRateBp('2,5%');
    expect(r.bp).toBe(250);
    expect(r.confidence).toBeLessThanOrEqual(50);
  });
  test('refuses negative, too many decimals, above 100%, empty, words', () => {
    expect(parseRateBp('-5%').bp).toBeNull();
    expect(parseRateBp('2.555%').bp).toBeNull();
    expect(parseRateBp('150%').bp).toBeNull();
    expect(parseRateBp('').bp).toBeNull();
    expect(parseRateBp('%').bp).toBeNull();
    expect(parseRateBp('GST').bp).toBeNull();
    expect(parseRateBp('1,000.5').bp).toBeNull();
  });
  test('percent sign raises confidence over a bare number', () => {
    expect(parseRateBp('18%').confidence).toBeGreaterThan(parseRateBp('18').confidence);
  });
});
