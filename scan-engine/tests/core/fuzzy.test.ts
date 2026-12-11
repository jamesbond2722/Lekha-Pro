import { describe, test, expect } from 'vitest';
import {
  levenshtein, similarityRatio, tokenSortRatio, tokenSetRatio, partialRatio, bestMatches,
} from '../../src/core/fuzzy.ts';

describe('levenshtein', () => {
  const T: [string, string, number][] = [
    ['', '', 0], ['a', '', 1], ['', 'abc', 3], ['kitten', 'sitting', 3], ['abc', 'abc', 0],
    ['flaw', 'lawn', 2], ['ganesh', 'ganesha', 1], ['thosand', 'thousand', 1],
  ];
  for (const [a, b, n] of T) {
    test(`distance ${JSON.stringify(a)} ${JSON.stringify(b)} = ${n}`, () => {
      expect(levenshtein(a, b)).toBe(n);
      expect(levenshtein(b, a)).toBe(n);
    });
  }
  test('counts code points, not UTF-16 units', () => {
    expect(levenshtein('\u{1F600}', 'a')).toBe(1);
  });
  test('works on non-Latin text', () => {
    expect(levenshtein('ಮೂಲ', 'ಮೂಲ')).toBe(0);
  });
});

describe('similarityRatio', () => {
  test('identical, case-insensitive, spacing-insensitive', () => {
    expect(similarityRatio('Sri Ganesh', 'sri  GANESH')).toBe(100);
  });
  test('nothing in common is 0', () => {
    expect(similarityRatio('abc', 'xyz')).toBe(0);
  });
  test('integer scores, known values', () => {
    expect(similarityRatio('kitten', 'sitting')).toBe(57);
    expect(similarityRatio('ramesh', 'rames')).toBe(83);
    expect(Number.isInteger(similarityRatio('abcde', 'abxde'))).toBe(true);
  });
  test('empty cases', () => {
    expect(similarityRatio('', '')).toBe(100);
    expect(similarityRatio('abc', '')).toBe(0);
  });
  test('unicode digits and odd spaces are normalised first', () => {
    expect(similarityRatio('Bill १२३', 'bill\u00a0123')).toBe(100);
  });
  test('always an integer from 0 to 100 (seeded strings)', () => {
    let seed = 7;
    const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
    const word = () => { let s = ''; const n = next() % 12; for (let i = 0; i < n; i++) s += String.fromCharCode(97 + (next() % 6)); return s; };
    for (let i = 0; i < 300; i++) {
      const a = word(); const b = word();
      for (const f of [similarityRatio, tokenSortRatio, tokenSetRatio, partialRatio]) {
        const r = f(a, b);
        expect(Number.isInteger(r)).toBe(true);
        expect(r).toBeGreaterThanOrEqual(0);
        expect(r).toBeLessThanOrEqual(100);
      }
      expect(similarityRatio(a, b)).toBe(similarityRatio(b, a));
    }
  });
  test('two 3000-character strings are compared in reasonable time', () => {
    const a = 'ab'.repeat(1500);
    const b = 'ba'.repeat(1500);
    const t0 = Date.now();
    similarityRatio(a, b);
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});

describe('token ratios', () => {
  test('tokenSortRatio ignores word order and punctuation', () => {
    expect(tokenSortRatio('Ganesh Sri Traders', 'sri ganesh, traders')).toBe(100);
  });
  test('tokenSetRatio ignores order and repeated words', () => {
    expect(tokenSetRatio('traders sri ganesh', 'Sri Ganesh Traders Traders')).toBe(100);
  });
  test('tokenSetRatio is lenient when one side is inside the other', () => {
    expect(tokenSetRatio('ramesh', 'ramesh kumar traders')).toBe(100);
    expect(tokenSortRatio('ramesh', 'ramesh kumar traders')).toBeLessThan(100);
  });
  test('tokenSetRatio on different words is low', () => {
    expect(tokenSetRatio('abc', 'xyz')).toBe(0);
  });
  test('tokenSetRatio with one wrong word is below 100', () => {
    expect(tokenSetRatio('sri ganesh traders', 'sri ganesh stores')).toBeLessThan(100);
    expect(tokenSetRatio('sri ganesh traders', 'sri ganesh stores')).toBeGreaterThan(50);
  });
  test('empty handling', () => {
    expect(tokenSetRatio('', '')).toBe(100);
    expect(tokenSetRatio('abc', '')).toBe(0);
    expect(tokenSortRatio('', '')).toBe(100);
    expect(tokenSortRatio('abc', '')).toBe(0);
  });
  test('only punctuation counts as empty', () => {
    expect(tokenSortRatio('&&& ,,,', '')).toBe(100);
  });
});

describe('partialRatio', () => {
  test('short text inside long text is 100', () => {
    expect(partialRatio('ganesh', 'sri ganesh traders')).toBe(100);
  });
  test('one slip inside long text is high', () => {
    expect(partialRatio('ganesk', 'sri ganesh traders')).toBe(83);
  });
  test('empty handling', () => {
    expect(partialRatio('', '')).toBe(100);
    expect(partialRatio('', 'abc')).toBe(0);
    expect(partialRatio('abc', '')).toBe(0);
  });
  test('symmetric', () => {
    expect(partialRatio('abc', 'xxabcxx')).toBe(partialRatio('xxabcxx', 'abc'));
  });
  test('same length texts fall back to the plain ratio', () => {
    expect(partialRatio('ramesh', 'rames!')).toBe(similarityRatio('ramesh', 'rames!'));
  });
  test('nothing in common is 0', () => {
    expect(partialRatio('abc', 'xxxxxxxx')).toBe(0);
  });
});

describe('bestMatches', () => {
  const names = ['Ramesh Traders', 'Rajesh Traders', 'Ramesh Kumar', 'Sri Ganesh Stores', 'Suresh & Sons'];
  test('ranks by score, best first', () => {
    const r = bestMatches('ramesh traders', names);
    expect(r[0].candidate).toBe('Ramesh Traders');
    expect(r[0].score).toBe(100);
    expect(r[0].index).toBe(0);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].score).toBeGreaterThanOrEqual(r[i].score);
  });
  test('word order does not matter in the default scorer', () => {
    const r = bestMatches('traders ramesh', names, { top: 1 });
    expect(r[0].candidate).toBe('Ramesh Traders');
    expect(r[0].score).toBe(100);
  });
  test('top limits the list and minScore drops weak matches', () => {
    expect(bestMatches('ramesh traders', names, { top: 2 })).toHaveLength(2);
    const strong = bestMatches('ramesh traders', names, { minScore: 80 });
    expect(strong.every((m) => m.score >= 80)).toBe(true);
    expect(strong.map((m) => m.candidate)).toContain('Rajesh Traders');
    expect(bestMatches('zzzz', names, { minScore: 90 })).toEqual([]);
  });
  test('default returns at most 5, top 0 or negative or NaN returns nothing', () => {
    const many = Array.from({ length: 20 }, (_, i) => 'name ' + i);
    expect(bestMatches('name', many)).toHaveLength(5);
    expect(bestMatches('name', many, { top: 0 })).toEqual([]);
    expect(bestMatches('name', many, { top: -3 })).toEqual([]);
    expect(bestMatches('name', many, { top: NaN })).toEqual([]);
    expect(bestMatches('name', many, { top: Infinity })).toHaveLength(20);
  });
  test('equal scores keep the original order (deterministic)', () => {
    const r = bestMatches('abc', ['xyz', 'xyw', 'abc', 'abc']);
    expect(r.map((m) => m.index)).toEqual([2, 3, 0, 1]);
  });
  test('empty candidate list and empty query', () => {
    expect(bestMatches('abc', [])).toEqual([]);
    const r = bestMatches('', ['', 'abc']);
    expect(r[0]).toEqual({ candidate: '', index: 0, score: 100 });
    expect(r[1].score).toBe(0);
  });
  test('the lenient scorers are opt-in: tokenSet and partial give 100 for a name inside a longer one', () => {
    const list = ['Ramesh Kumar Traders', 'Rajesh Traders'];
    expect(bestMatches('ramesh', list, { scorer: 'tokenSet', top: 1 })[0].score).toBe(100);
    expect(bestMatches('ramesh', list, { scorer: 'partial', top: 1 })[0].score).toBe(100);
    expect(bestMatches('ramesh', list, { top: 1 })[0].score).toBeLessThan(100);
  });
  test('scorer ratio and tokenSort', () => {
    expect(bestMatches('ganesh sri', ['sri ganesh'], { scorer: 'tokenSort' })[0].score).toBe(100);
    expect(bestMatches('ganesh sri', ['sri ganesh'], { scorer: 'ratio' })[0].score).toBeLessThan(100);
  });
  test('a ledger list of 5000 names is searched in under 300 ms', () => {
    const list = Array.from({ length: 5000 }, (_, i) => 'Supplier Number ' + i + ' Traders');
    const t0 = Date.now();
    const r = bestMatches('supplier number 4321 traders', list, { top: 3 });
    expect(Date.now() - t0).toBeLessThan(300);
    expect(r[0].candidate).toBe('Supplier Number 4321 Traders');
  });
  test('does not change the candidate list', () => {
    const copy = names.slice();
    bestMatches('ramesh', copy);
    expect(copy).toEqual(names);
  });
});
