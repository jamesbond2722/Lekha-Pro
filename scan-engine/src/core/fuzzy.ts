// src/core/fuzzy.ts
// Fuzzy string matching. All scores are integers 0..100, computed with integer maths only.
// Every scorer lower-cases and normalises (normalizeText) both sides first.

import { normalizeText, tokenize } from './text.ts';

function levArr(x: string[], y: string[]): number {
  if (x.length === 0) return y.length;
  if (y.length === 0) return x.length;
  let prev = new Array<number>(y.length + 1);
  let cur = new Array<number>(y.length + 1);
  for (let j = 0; j <= y.length; j++) prev[j] = j;
  for (let i = 1; i <= x.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    const t = prev; prev = cur; cur = t;
  }
  return prev[y.length];
}

/** Edit distance between two strings, counted in Unicode code points. */
export function levenshtein(a: string, b: string): number {
  return levArr(Array.from(a), Array.from(b));
}

/** round(100 * num / den) using integers only, half rounds up. den must be > 0. */
function pct(num: number, den: number): number {
  return Math.floor((200 * num + den) / (2 * den));
}

function norm(s: string): string {
  return normalizeText(s).toLowerCase();
}

function ratioOfArrays(x: string[], y: string[]): number {
  const max = Math.max(x.length, y.length);
  if (max === 0) return 100;
  return pct(max - levArr(x, y), max);
}

function ratioOfNormalized(a: string, b: string): number {
  return ratioOfArrays(Array.from(a), Array.from(b));
}

/** 100 = identical (ignoring case and spacing), 0 = nothing in common. */
export function similarityRatio(a: string, b: string): number {
  return ratioOfNormalized(norm(a), norm(b));
}

/** Word order does not matter: 'ganesh sri traders' matches 'sri ganesh traders'. */
export function tokenSortRatio(a: string, b: string): number {
  const ta = tokenize(a).sort().join(' ');
  const tb = tokenize(b).sort().join(' ');
  return ratioOfNormalized(ta, tb);
}

/**
 * Like tokenSortRatio, but words that appear on both sides are set aside first.
 * LENIENT: if one side's words are all inside the other ('ramesh' vs 'ramesh traders'), the score is 100.
 * Callers that choose between candidates must still check for near-ties.
 */
export function tokenSetRatio(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (ta.length === 0 && tb.length === 0) return 100;
  if (ta.length === 0 || tb.length === 0) return 0;
  const sa = new Set(ta);
  const sb = new Set(tb);
  const common: string[] = [];
  const onlyA: string[] = [];
  const onlyB: string[] = [];
  for (const w of sa) { if (sb.has(w)) common.push(w); else onlyA.push(w); }
  for (const w of sb) { if (!sa.has(w)) onlyB.push(w); }
  common.sort(); onlyA.sort(); onlyB.sort();
  const t0 = common.join(' ');
  const t1 = (t0 + ' ' + onlyA.join(' ')).trim();
  const t2 = (t0 + ' ' + onlyB.join(' ')).trim();
  let best = ratioOfNormalized(t1, t2);
  if (t0 !== '') {
    best = Math.max(best, ratioOfNormalized(t0, t1), ratioOfNormalized(t0, t2));
  }
  return best;
}

/**
 * Best match of the shorter text against any same-length slice of the longer text.
 * LENIENT like tokenSetRatio: a short text found inside a long one scores 100. Symmetric.
 * Cost grows with (length of longer) x (length of shorter) squared: use it on names, not on pages.
 */
export function partialRatio(a: string, b: string): number {
  const x = Array.from(norm(a));
  const y = Array.from(norm(b));
  const s = x.length <= y.length ? x : y;
  const l = x.length <= y.length ? y : x;
  if (s.length === 0) return l.length === 0 ? 100 : 0;
  if (s.length === l.length) return ratioOfArrays(s, l);
  let best = 0;
  for (let i = 0; i + s.length <= l.length; i++) {
    const r = pct(s.length - levArr(s, l.slice(i, i + s.length)), s.length);
    if (r > best) best = r;
    if (best === 100) break;
  }
  return best;
}

export type Scorer = 'best' | 'ratio' | 'tokenSort' | 'tokenSet' | 'partial';
export interface MatchOptions {
  top?: number;          // how many to return (default 5)
  minScore?: number;     // drop scores below this (default 0)
  scorer?: Scorer;       // default 'best' = the higher of similarityRatio and tokenSortRatio (both strict)
}
export interface FuzzyMatch { candidate: string; index: number; score: number }

function scoreWith(scorer: Scorer, q: string, c: string): number {
  switch (scorer) {
    case 'ratio': return similarityRatio(q, c);
    case 'tokenSort': return tokenSortRatio(q, c);
    case 'tokenSet': return tokenSetRatio(q, c);
    case 'partial': return partialRatio(q, c);
    default: return Math.max(similarityRatio(q, c), tokenSortRatio(q, c));
  }
}

/**
 * Ranks candidates against the query, best first. Equal scores keep the original order
 * (deterministic). The lenient scorers ('tokenSet', 'partial') are opt-in: callers that pick a
 * winner must still look at the gap between the first and second result (near-tie check).
 */
export function bestMatches(query: string, candidates: string[], options: MatchOptions = {}): FuzzyMatch[] {
  const top = options.top === undefined ? 5 : options.top;
  const minScore = options.minScore === undefined ? 0 : options.minScore;
  const scorer = options.scorer === undefined ? 'best' : options.scorer;
  if (!(top >= 1)) return [];
  const out: FuzzyMatch[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const score = scoreWith(scorer, query, candidates[i]);
    if (score >= minScore) out.push({ candidate: candidates[i], index: i, score });
  }
  out.sort((p, q) => (q.score - p.score) || (p.index - q.index));
  return out.slice(0, Math.floor(top));
}
