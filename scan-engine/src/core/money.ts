// src/core/money.ts
// Money parsing and formatting. Integer paise only. No parseFloat, no Math.round(x * 100).

import type { Issue } from './types.ts';
import { normalizeText } from './text.ts';
import { classifyGroups, countChar, digitsToSafeInt, isDigits } from './digits.ts';

export interface MoneyAlternative { paise: number; confidence: number; note: string }
export interface MoneyParse {
  paise: number | null;          // signed integer paise, or null when unsure
  sign: 1 | -1;                  // -1 when the text said negative (minus, trailing minus, brackets)
  side: 'Dr' | 'Cr' | null;      // printed Dr / Cr marker. It does NOT change the sign.
  confidence: number;            // 0..100 integer
  alternatives: MoneyAlternative[];
  issues: Issue[];
}

const PREFIXES = ['₹', 'inr', 'rs.', 'rs', 'rupees', 'rupee'];
const SUFFIXES = ['inr', 'rs.', 'rs'];

function mkIssue(code: string, message: string): Issue {
  return { code, severity: 'warn', message };
}

function sgn(sign: 1 | -1, v: number): number {
  return v === 0 ? 0 : sign * v;
}

interface Unwrapped { body: string; neg: number; side: 'Dr' | 'Cr' | null }

/** Removes currency words, brackets, minus signs, Cr/Dr and '/-' from both ends. */
function unwrap(raw: string): Unwrapped {
  let s = normalizeText(raw);
  let neg = 0;
  let side: 'Dr' | 'Cr' | null = null;
  let changed = true;
  while (changed) {
    changed = false;
    s = s.trim();
    const low = s.toLowerCase();
    if (s.length > 2 && s.startsWith('(') && s.endsWith(')')) {
      s = s.slice(1, -1); neg++; changed = true; continue;
    }
    if (low.endsWith('cr') || low.endsWith('dr')) {
      const rest = s.slice(0, -2);
      if (rest.length > 0 && /[0-9.\s)]$/.test(rest)) {
        side = low.endsWith('cr') ? 'Cr' : 'Dr'; s = rest; changed = true; continue;
      }
    }
    if (s.endsWith('/-') || s.endsWith('/=')) { s = s.slice(0, -2); changed = true; continue; }
    if (s.length > 1 && s.endsWith('-')) { s = s.slice(0, -1); neg++; changed = true; continue; }
    const c0 = s[0];
    if (s.length > 1 && (c0 === '-' || c0 === '−' || c0 === '–')) { s = s.slice(1); neg++; changed = true; continue; }
    if (s.length > 1 && c0 === '+') { s = s.slice(1); changed = true; continue; }
    let hit = false;
    for (const p of PREFIXES) {
      if (low.startsWith(p)) { s = s.slice(p.length); hit = true; break; }
    }
    if (hit) { changed = true; continue; }
    for (const p of SUFFIXES) {
      if (low.endsWith(p)) {
        const rest = s.slice(0, s.length - p.length);
        if (rest.length > 0 && /[0-9\s]$/.test(rest)) { s = rest; hit = true; break; }
      }
    }
    if (hit) changed = true;
  }
  return { body: s, neg, side };
}

type Body =
  | { ok: true; int: string; dec: string; conf: number; issues: Issue[] }
  | { ok: false; code: string; message: string; alts: MoneyAlternative[] };

function bad(code: string, message: string, alts: MoneyAlternative[] = []): Body {
  return { ok: false, code, message, alts };
}

function toPaise(int: string, dec2: string): number | null {
  return digitsToSafeInt((int === '' ? '0' : int) + dec2);
}

function allZeros(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (s[i] !== '0') return false;
  return true;
}

/** Decides what the digits after the decimal point mean. */
function readDecimals(int: string, dec: string, grouped: boolean, conf: number, issues: Issue[]): Body {
  if (dec.length <= 2) return { ok: true, int, dec: (dec + '00').slice(0, 2), conf, issues };
  if (dec.length === 3) {
    const alts: MoneyAlternative[] = [];
    if (dec[2] === '0') {
      const v = toPaise(int, dec.slice(0, 2));
      if (v !== null) alts.push({ paise: v, confidence: 40, note: 'decimal point; the extra zero is ignored' });
    }
    if (!grouped && int.length >= 1 && int.length <= 3) {
      const v = toPaise(int + dec, '00');
      if (v !== null) alts.push({ paise: v, confidence: 40, note: 'full stop used as a thousands separator' });
    }
    return bad('AMBIGUOUS_DECIMALS', 'Three digits after the decimal point: cannot tell paise from a thousands separator', alts);
  }
  if (allZeros(dec.slice(2))) {
    issues.push(mkIssue('EXTRA_ZEROS', 'More than two decimals, all extra digits are zero; they were ignored'));
    return { ok: true, int, dec: dec.slice(0, 2), conf: Math.min(conf, 80), issues };
  }
  return bad('TOO_MANY_DECIMALS', 'More than two decimals in a money value');
}

function interpretBody(body: string): Body {
  const nC = countChar(body, ',');
  const nD = countChar(body, '.');
  const issues: Issue[] = [];

  if (nC > 0 && nD > 0) {
    const lastC = body.lastIndexOf(',');
    const lastD = body.lastIndexOf('.');
    let conf = 95;
    let intRaw: string; let dec: string; let sep: string;
    if (lastD > lastC) {
      if (nD > 1) return bad('INVALID_FORMAT', 'Mixed separators');
      intRaw = body.slice(0, lastD); dec = body.slice(lastD + 1); sep = ',';
    } else {
      if (nC > 1) return bad('INVALID_FORMAT', 'Mixed separators');
      intRaw = body.slice(0, lastC); dec = body.slice(lastC + 1); sep = '.'; conf = 70;
      issues.push(mkIssue('SWAPPED_SEPARATORS', 'Read with comma as decimal point and full stop as thousands separator; please check'));
    }
    const groups = intRaw.split(sep);
    for (const g of groups) if (!isDigits(g)) return bad('INVALID_FORMAT', 'Separator in a wrong place');
    if (classifyGroups(groups) === null) {
      conf = Math.min(conf, 40);
      issues.push(mkIssue('ODD_GROUPING', 'Digit groups do not follow Indian or Western grouping'));
    }
    return readDecimals(groups.join(''), dec, true, conf, issues);
  }

  if (nC > 0) {
    const groups = body.split(',');
    for (const g of groups) if (!isDigits(g)) return bad('INVALID_FORMAT', 'Comma in a wrong place');
    if (nC === 1 && groups[1].length < 3) {
      const alts: MoneyAlternative[] = [];
      const a = toPaise(groups[0], (groups[1] + '00').slice(0, 2));
      if (a !== null) alts.push({ paise: a, confidence: 50, note: 'comma as decimal point' });
      const b = toPaise(groups.join(''), '00');
      if (b !== null) alts.push({ paise: b, confidence: 20, note: 'comma as a wrongly placed thousands separator' });
      return bad('AMBIGUOUS_COMMA', 'A comma followed by one or two digits could be a decimal point', alts);
    }
    let conf = 95;
    if (classifyGroups(groups) === null) {
      conf = 40;
      issues.push(mkIssue('ODD_GROUPING', 'Digit groups do not follow Indian or Western grouping'));
    }
    return { ok: true, int: groups.join(''), dec: '00', conf, issues };
  }

  if (nD > 1) {
    const groups = body.split('.');
    if (classifyGroups(groups) === null) return bad('INVALID_FORMAT', 'Several full stops in a number');
    issues.push(mkIssue('DOT_GROUPING', 'Full stops used as thousands separators; please check'));
    return { ok: true, int: groups.join(''), dec: '00', conf: 50, issues };
  }

  if (nD === 1) {
    const i = body.indexOf('.');
    const intPart = body.slice(0, i);
    const dec = body.slice(i + 1);
    if (intPart === '' && dec === '') return bad('NOT_A_NUMBER', 'Only a full stop');
    return readDecimals(intPart, dec, false, 95, issues);
  }

  return { ok: true, int: body, dec: '00', conf: 95, issues };
}

/** Parses a money text into integer paise. Returns paise null (plus an issue) when unsure. */
export function parseMoney(text: string): MoneyParse {
  const u = unwrap(text);
  const sign: 1 | -1 = u.neg === 1 ? -1 : 1;
  const fail = (code: string, message: string, alts: MoneyAlternative[] = []): MoneyParse => ({
    paise: null, sign, side: u.side, confidence: 0,
    alternatives: alts.map((a) => ({ ...a, paise: sgn(sign, a.paise) })),
    issues: [mkIssue(code, message)],
  });
  const body = u.body;
  if (body === '') return fail('EMPTY', 'No number found');
  if (!/[0-9]/.test(body)) return fail('NOT_A_NUMBER', 'No digits found');
  if (u.neg > 1) return fail('DOUBLE_NEGATIVE', 'More than one negative marker');
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (!((c >= '0' && c <= '9') || c === ',' || c === '.')) {
      return fail('INVALID_FORMAT', 'Unexpected character in a number (spaces inside a number are not accepted)');
    }
  }
  const r = interpretBody(body);
  if (!r.ok) return fail(r.code, r.message, r.alts);
  const v = toPaise(r.int, r.dec);
  if (v === null) return fail('OVERFLOW', 'Number is larger than the safe limit');
  return { paise: sgn(sign, v), sign, side: u.side, confidence: r.conf, alternatives: [], issues: r.issues };
}

// ---------- formatting ----------

function groupIndian(digits: string): string {
  if (digits.length <= 3) return digits;
  let rest = digits.slice(0, -3);
  const parts: string[] = [digits.slice(-3)];
  while (rest.length > 2) { parts.unshift(rest.slice(-2)); rest = rest.slice(0, -2); }
  if (rest.length > 0) parts.unshift(rest);
  return parts.join(',');
}

function groupWestern(digits: string): string {
  const parts: string[] = [];
  let rest = digits;
  while (rest.length > 3) { parts.unshift(rest.slice(-3)); rest = rest.slice(0, -3); }
  parts.unshift(rest);
  return parts.join(',');
}

function formatWith(paise: number, grouper: (d: string) => string): string {
  if (!Number.isSafeInteger(paise)) throw new RangeError('formatPaise needs a safe integer');
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const frac = abs % 100;
  const fs = frac < 10 ? '0' + String(frac) : String(frac);
  return (paise < 0 ? '-' : '') + grouper(String(rupees)) + '.' + fs;
}

/** 12345678 -> '1,23,456.78' (Indian grouping). */
export function formatPaise(paise: number): string {
  return formatWith(paise, groupIndian);
}

/** 12345678 -> '123,456.78'. */
export function formatPaiseWestern(paise: number): string {
  return formatWith(paise, groupWestern);
}

// ---------- OCR repair ----------

export interface OcrRepair { index: number; from: string; to: string }

const OCR_MAP: Record<string, string> = { O: '0', o: '0', l: '1', I: '1', '|': '1', S: '5', B: '8', Z: '2' };

/**
 * For ONE cell that is meant to be a number. Maps look-alike letters to digits, but only when the
 * whole result is then a valid number shape and at least one real digit was already there.
 * Otherwise returns the text unchanged. Callers must mark repaired fields 'repaired'.
 */
export function repairNumericOcr(text: string): { text: string; repairs: OcrRepair[] } {
  let out = '';
  let digits = 0;
  const repairs: OcrRepair[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const m = Object.prototype.hasOwnProperty.call(OCR_MAP, ch) ? OCR_MAP[ch] : undefined;
    if (m !== undefined) { out += m; repairs.push({ index: i, from: ch, to: m }); continue; }
    out += ch;
    if (ch >= '0' && ch <= '9') digits++;
  }
  if (repairs.length === 0) return { text, repairs: [] };
  if (digits === 0 || !/^[-(]?[0-9.][0-9,.]*[)-]?$/.test(out)) return { text, repairs: [] };
  return { text: out, repairs };
}
