import { describe, test, expect } from 'vitest';
import { Rng, hashString, ITEMS, THEMES, CITIES } from '../../src/fixtures/random.ts';

describe('Rng', () => {
  test('same seed gives the same stream', () => {
    const a = new Rng(42), b = new Rng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  test('different seeds differ', () => { expect(new Rng(1).next()).not.toBe(new Rng(2).next()); });
  test('next stays in [0,1)', () => { const r = new Rng(7); for (let i = 0; i < 2000; i++) { const v = r.next(); expect(v >= 0 && v < 1).toBe(true); } });
  test('int is inclusive and in range', () => {
    const r = new Rng(9); const seen = new Set<number>();
    for (let i = 0; i < 500; i++) { const v = r.int(3, 6); expect(v >= 3 && v <= 6).toBe(true); seen.add(v); }
    expect(seen.size).toBe(4);
  });
  test('int with lo = hi, and hi < lo throws', () => { expect(new Rng(1).int(5, 5)).toBe(5); expect(() => new Rng(1).int(6, 5)).toThrow(); });
  test('pick of an empty list throws', () => { expect(() => new Rng(1).pick([])).toThrow(); });
  test('shuffle keeps the same members and does not change the input', () => {
    const src = [1, 2, 3, 4, 5, 6]; const out = new Rng(3).shuffle(src);
    expect(src).toEqual([1, 2, 3, 4, 5, 6]); expect(out.slice().sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  test('seed 0 and huge seeds work', () => { expect(Number.isFinite(new Rng(0).next())).toBe(true); expect(Number.isFinite(new Rng(4294967296 * 3 + 5).next())).toBe(true); });
  test('fork is deterministic for the same parent state', () => { expect(new Rng(5).fork('x').next()).toBe(new Rng(5).fork('x').next()); });
  test('hashString is stable', () => { expect(hashString('T1')).toBe(hashString('T1')); expect(hashString('T1')).not.toBe(hashString('T2')); });
});

describe('fake data lists', () => {
  test('every theme has items with sane rate ranges', () => {
    for (const t of THEMES) { expect(ITEMS[t].length).toBeGreaterThan(3); for (const i of ITEMS[t]) { expect(i.rateLo).toBeGreaterThan(0); expect(i.rateHi >= i.rateLo).toBe(true); } }
  });
  test('cities carry two-digit state codes', () => { for (const c of CITIES) expect(c.stateCode).toMatch(/^[0-9]{2}$/); });
});
