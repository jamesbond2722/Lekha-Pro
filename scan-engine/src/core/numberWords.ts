// src/core/numberWords.ts
// Amount in words (English, Indian style): 'Rupees One Lakh ... and Seventy Eight Paise Only'.
// Integer maths only. Unknown words are never ignored: the result is null plus an issue.
// KNOWN LIMIT: amounts of 1,000 crore (10^10 rupees) and above are not supported in either direction.

import type { Issue } from './types.ts';
import { tokenize } from './text.ts';
import { levenshtein } from './fuzzy.ts';

export interface WordsAlternative { paise: number; confidence: number; note: string }
export interface WordsParse {
  paise: number | null;
  confidence: number;               // 0..100
  alternatives: WordsAlternative[];
  issues: Issue[];
}

const UNITS = new Map<string, number>([
  ['zero', 0], ['one', 1], ['two', 2], ['three', 3], ['four', 4], ['five', 5], ['six', 6], ['seven', 7],
  ['eight', 8], ['nine', 9], ['ten', 10], ['eleven', 11], ['twelve', 12], ['thirteen', 13],
  ['fourteen', 14], ['fifteen', 15], ['sixteen', 16], ['seventeen', 17], ['eighteen', 18], ['nineteen', 19],
]);
const TENS = new Map<string, number>([
  ['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50], ['sixty', 60], ['seventy', 70],
  ['eighty', 80], ['ninety', 90],
]);
const SCALES = new Map<string, number>([
  ['thousand', 1000], ['lakh', 100000], ['lakhs', 100000], ['lac', 100000], ['lacs', 100000],
  ['crore', 10000000], ['crores', 10000000],
]);
// Largest group allowed in front of each scale. 'Two Hundred Thousand' is accepted (Western habit),
// 'One Hundred Lakh' is not.
const SCALE_MAX = new Map<number, number>([[1000, 999], [100000, 99], [10000000, 999]]);
const RUPEE_WORDS = new Set(['rupees', 'rupee', 'rs', 'inr']);
const PAISE_WORDS = new Set(['paise', 'paisa', 'paisas']);
// Words a one-letter spelling mistake may be repaired to. Short words are never repaired.
const VOCAB: string[] = [
  'zero', 'three', 'four', 'five', 'nine', 'seven', 'eight', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty', 'fifty', 'sixty',
  'seventy', 'eighty', 'ninety', 'hundred', 'thousand', 'lakh', 'crore',
];
const MAX_PAISE = 1000000000000; // 1,000 crore rupees, exclusive

function mkIssue(code: string, message: string, severity: Issue['severity'] = 'warn'): Issue {
  return { code, severity, message };
}

function isNumberWord(t: string): boolean {
  return UNITS.has(t) || TENS.has(t) || SCALES.has(t) || t === 'hundred';
}

type Resolved = { kind: 'ok'; word: string; fixed: boolean } | { kind: 'unknown' } | { kind: 'ambiguous' };

function resolve(tok: string): Resolved {
  if (isNumberWord(tok)) return { kind: 'ok', word: tok, fixed: false };
  if (tok.length < 5) return { kind: 'unknown' };
  const hits = VOCAB.filter((w) => levenshtein(tok, w) === 1);
  if (hits.length === 1) return { kind: 'ok', word: hits[0], fixed: true };
  return hits.length > 1 ? { kind: 'ambiguous' } : { kind: 'unknown' };
}

type Run = { ok: true; value: number; implied: boolean } | { ok: false; code: string; message: string };

/**
 * Value of a run of number words, in whole units. 'and' is only allowed right after 'hundred' or a
 * scale word and right before another number word ('One Hundred and Fifty'). A bare first word
 * ('Hundred', 'Lakh') means one of it, and is reported as implied.
 */
function evalRun(raw: string[]): Run {
  const err = (code: string, message: string): Run => ({ ok: false, code, message });
  const t: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i];
    if (w !== 'and') { t.push(w); continue; }
    const prev = t.length > 0 ? t[t.length - 1] : '';
    const next = i + 1 < raw.length ? raw[i + 1] : '';
    if (!(prev === 'hundred' || SCALES.has(prev)) || !isNumberWord(next)) {
      return err('BAD_AND', "The word 'and' is in a wrong place");
    }
  }
  if (t.length === 0) return err('NO_NUMBER', 'No number words found');
  if (t.includes('zero')) {
    return t.length === 1 ? { ok: true, value: 0, implied: false } : err('BAD_ORDER', 'Zero cannot be combined with other number words');
  }
  const order = (): Run => err('BAD_ORDER', 'Number words are in the wrong order');
  let total = 0;
  let lastScale = Number.POSITIVE_INFINITY;
  let hund = 0;            // hundreds of the current group (0..9)
  let low = 0;             // 0..99 part of the current group
  let state = 0;           // 0 nothing yet, 1 after a tens word, 2 after units/teens
  let hundSeen = false;
  let implied = false;
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    const u = UNITS.get(w);
    const tn = TENS.get(w);
    const sc = SCALES.get(w);
    if (u !== undefined) {
      if (state === 0) { low = u; state = 2; }
      else if (state === 1 && u <= 9) { low += u; state = 2; }
      else return order();
    } else if (tn !== undefined) {
      if (state !== 0) return order();
      low = tn; state = 1;
    } else if (w === 'hundred') {
      if (hundSeen) return order();
      if (state === 2 && low >= 1 && low <= 9) { hund = low; low = 0; state = 0; }
      else if (state === 0 && i === 0) { hund = 1; implied = true; }
      else return order();
      hundSeen = true;
    } else if (sc !== undefined) {
      let g = hund * 100 + low;
      if (g === 0) {
        if (i !== 0) return order();
        g = 1; implied = true;
      }
      if (sc >= lastScale) return order();
      if (g > (SCALE_MAX.get(sc) as number)) return err('TOO_BIG', 'The number in front of a scale word is too large');
      total += g * sc;
      lastScale = sc; hund = 0; low = 0; state = 0; hundSeen = false;
    } else {
      return err('UNKNOWN_WORD', 'Unknown word "' + w + '"');
    }
  }
  return { ok: true, value: total + hund * 100 + low, implied };
}

type Runs =
  | { ok: true; rupee: string[]; paise: string[]; sawPaise: boolean; rupeeWordOnly: boolean; ambiguousAnd: boolean }
  | { ok: false; code: string; message: string };

function hasNumber(w: string[]): boolean {
  return w.some((x) => x !== 'and');
}

/** Cuts the words into a rupee run and a paise run, using the unit words and 'and'. */
function splitRuns(words: string[]): Runs {
  const bad = (code: string, message: string): Runs => ({ ok: false, code, message });
  let cur: string[] = [];
  let rupee: string[] = [];
  let sawRupee = false;
  let sawPaise = false;
  let closedRupee = false;     // 'Fifty Rupees ...': the rupee word came after its number
  let paiseRaw: string[] = [];
  for (const w of words) {
    if (RUPEE_WORDS.has(w)) {
      if (sawRupee) return bad('DUPLICATE_UNIT', 'The word for rupees appears twice');
      if (sawPaise) return bad('BAD_ORDER', 'The word for rupees comes after Paise');
      sawRupee = true;
      if (hasNumber(cur)) { rupee = cur; cur = []; closedRupee = true; }
    } else if (PAISE_WORDS.has(w)) {
      if (sawPaise) return bad('DUPLICATE_UNIT', 'The word Paise appears twice');
      sawPaise = true; paiseRaw = cur; cur = [];
    } else {
      if (sawPaise) return bad('TRAILING_WORDS', 'Words found after Paise');
      cur.push(w);
    }
  }
  if (!sawPaise) {
    if (closedRupee) {
      return cur.length > 0 ? bad('TRAILING_WORDS', 'Words found after Rupees')
        : { ok: true, rupee, paise: [], sawPaise, rupeeWordOnly: false, ambiguousAnd: false };
    }
    return { ok: true, rupee: cur, paise: [], sawPaise, rupeeWordOnly: false, ambiguousAnd: false };
  }
  if (closedRupee) {
    const p = paiseRaw[0] === 'and' ? paiseRaw.slice(1) : paiseRaw;
    return { ok: true, rupee, paise: p, sawPaise, rupeeWordOnly: false, ambiguousAnd: false };
  }
  // Rupees and paise share one run: the LAST 'and' with words on both sides is the split point.
  const i = paiseRaw.lastIndexOf('and');
  if (i > 0 && i < paiseRaw.length - 1) {
    const prev = paiseRaw[i - 1];
    const ambiguousAnd = prev === 'hundred' || SCALES.has(prev);
    return { ok: true, rupee: paiseRaw.slice(0, i), paise: paiseRaw.slice(i + 1), sawPaise, rupeeWordOnly: false, ambiguousAnd };
  }
  return { ok: true, rupee: [], paise: paiseRaw, sawPaise, rupeeWordOnly: sawRupee, ambiguousAnd: false };
}

function fail(code: string, message: string): WordsParse {
  return { paise: null, confidence: 0, alternatives: [], issues: [mkIssue(code, message)] };
}

/**
 * 'Rupees ... and ... Paise Only' to whole paise. Returns paise null plus an issue when any word
 * is not understood. One-letter spelling mistakes in words of 5+ letters are repaired and flagged
 * (SPELLING_FIXED, confidence 70 or less).
 */
export function wordsToPaise(text: string): WordsParse {
  const toks = tokenize(text);
  if (toks.length === 0) return fail('EMPTY', 'The amount in words is empty');
  const onlyAt = toks.indexOf('only');
  if (onlyAt !== -1 && onlyAt < toks.length - 1) return fail('TRAILING_WORDS', 'Words found after "Only"');
  const body = onlyAt === -1 ? toks : toks.slice(0, onlyAt);

  const words: string[] = [];
  const issues: Issue[] = [];
  let fixes = 0;
  for (const tok of body) {
    if (tok === 'and' || RUPEE_WORDS.has(tok) || PAISE_WORDS.has(tok) || isNumberWord(tok)) { words.push(tok); continue; }
    const r = resolve(tok);
    if (r.kind === 'ok') {
      fixes++; words.push(r.word);
      issues.push(mkIssue('SPELLING_FIXED', '"' + tok + '" was read as "' + r.word + '"'));
    } else {
      return fail('UNKNOWN_WORD', (r.kind === 'ambiguous' ? 'Cannot tell which number word is meant by "' : 'Unknown word "') + tok + '"');
    }
  }

  const runs = splitRuns(words);
  if (!runs.ok) return fail(runs.code, runs.message);
  if (runs.sawPaise && runs.paise.length === 0) return fail('NO_NUMBER', 'The word Paise has no number before it');
  const rv = runs.rupee.length > 0 ? evalRun(runs.rupee) : null;
  if (rv !== null && !rv.ok) return fail(rv.code, rv.message);
  const pv = runs.paise.length > 0 ? evalRun(runs.paise) : null;
  if (pv !== null && !pv.ok) return fail(pv.code, pv.message);
  if (rv === null && pv === null) return fail('NO_NUMBER', 'No number words found');

  const rupees = rv === null ? 0 : rv.value;
  const paisePart = pv === null ? 0 : pv.value;
  if (rv !== null && paisePart > 99) return fail('PAISE_RANGE', 'The paise part is more than 99');
  const paise = rupees * 100 + paisePart;
  if (!Number.isSafeInteger(paise) || paise >= MAX_PAISE) return fail('TOO_BIG', 'Amounts of 1,000 crore and above are not supported');

  let confidence = fixes > 0 ? Math.max(40, 80 - 10 * fixes) : 95;
  const alternatives: WordsAlternative[] = [];
  if ((rv !== null && rv.implied) || (pv !== null && pv.implied)) {
    confidence = Math.min(confidence, 85);
    issues.push(mkIssue('IMPLIED_ONE', 'A scale word had no number in front of it; read as one', 'info'));
  }
  if (runs.rupeeWordOnly) {
    confidence = Math.min(confidence, 75);
    issues.push(mkIssue('RUPEES_WITH_PAISE_ONLY', 'The sentence starts with Rupees but only gives paise'));
  }
  if (runs.ambiguousAnd) {
    confidence = Math.min(confidence, 85);
    issues.push(mkIssue('AND_AMBIGUOUS', 'Read as rupees and paise; the whole phrase could also be a number of paise', 'info'));
    const whole = evalRun(runs.rupee.concat(['and'], runs.paise));
    if (whole.ok) alternatives.push({ paise: whole.value, confidence: 40, note: 'whole phrase read as paise only' });
  }
  return { paise, confidence, alternatives, issues };
}

const UNIT_NAMES = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS_NAMES = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function idiv(a: number, b: number): number {
  return (a - (a % b)) / b;
}

function below100(n: number): string {
  if (n < 20) return UNIT_NAMES[n];
  const t = idiv(n, 10);
  const u = n % 10;
  return u === 0 ? TENS_NAMES[t] : TENS_NAMES[t] + ' ' + UNIT_NAMES[u];
}

function below1000(n: number): string {
  const h = idiv(n, 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h > 0) parts.push(UNIT_NAMES[h], 'Hundred');
  if (r > 0) parts.push(below100(r));
  return parts.join(' ');
}

function rupeesToWords(r: number): string {
  if (r === 0) return 'Zero';
  const parts: string[] = [];
  const crore = idiv(r, 10000000);
  const lakh = idiv(r, 100000) % 100;
  const thousand = idiv(r, 1000) % 100;
  const rest = r % 1000;
  if (crore > 0) parts.push(below1000(crore), 'Crore');
  if (lakh > 0) parts.push(below100(lakh), 'Lakh');
  if (thousand > 0) parts.push(below100(thousand), 'Thousand');
  if (rest > 0) parts.push(below1000(rest));
  return parts.join(' ');
}

/** The standard Indian bill sentence. Throws RangeError for negative, fractional or 1,000 crore and above. */
export function paiseToWords(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise < 0) throw new RangeError('paiseToWords needs a whole, non-negative number of paise');
  if (paise >= MAX_PAISE) throw new RangeError('Amounts of 1,000 crore and above are not supported');
  const ps = paise % 100;
  let s = 'Rupees ' + rupeesToWords(idiv(paise, 100));
  if (ps > 0) s += ' and ' + below100(ps) + (ps === 1 ? ' Paisa' : ' Paise');
  return s + ' Only';
}
