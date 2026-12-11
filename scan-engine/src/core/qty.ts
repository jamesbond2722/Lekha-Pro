// src/core/qty.ts
// Quantity (milli-units) and tax-percent (basis points) parsing. Integer maths only.

import type { Issue } from './types.ts';
import { normalizeText } from './text.ts';
import { classifyGroups, countChar, digitsToSafeInt, isDigits } from './digits.ts';

export interface QtyParse { qtyMilli: number | null; unit: string | null; confidence: number; issues: Issue[] }
export interface RateParse { bp: number | null; confidence: number; issues: Issue[] }

function mkIssue(code: string, message: string): Issue {
  return { code, severity: 'warn', message };
}

function allZeros(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (s[i] !== '0') return false;
  return true;
}

function isDigitChar(c: string): boolean {
  return c >= '0' && c <= '9';
}

/**
 * '10' -> 10000, '2.250' -> 2250, '0.5' -> 500, '10 NOS' -> 10000 + unit 'NOS', '1,000.000' -> 1000000.
 * More than 3 decimals are rounded half-up with integer maths and flagged ROUNDED.
 */
export function parseQtyMilli(text: string): QtyParse {
  const fail = (code: string, message: string): QtyParse =>
    ({ qtyMilli: null, unit: null, confidence: 0, issues: [mkIssue(code, message)] });
  let s = normalizeText(text);
  let neg = 0;
  if (s.length > 2 && s.startsWith('(') && s.endsWith(')')) { s = s.slice(1, -1).trim(); neg++; }
  if (s.length > 1 && (s[0] === '-' || s[0] === '−')) { s = s.slice(1).trim(); neg++; }
  if (neg > 1) return fail('DOUBLE_NEGATIVE', 'More than one negative marker');

  let i = 0;
  while (i < s.length && (isDigitChar(s[i]) || s[i] === ',' || s[i] === '.')) i++;
  const token = s.slice(0, i);
  let rest = s.slice(i).trim();
  if (!/[0-9]/.test(token)) return fail('NOT_A_NUMBER', 'No quantity found');

  let unit: string | null = null;
  if (rest !== '') {
    while (rest.endsWith('.')) rest = rest.slice(0, -1);
    const up = rest.toUpperCase();
    let okUnit = up.length > 0 && up.length <= 12;
    for (const ch of up) {
      if (!(/\p{L}/u.test(ch) || ch === '.' || ch === '/' || ch === '-')) okUnit = false;
    }
    if (!okUnit) return fail('UNIT_INVALID', 'Text after the quantity is not a unit');
    unit = up;
  }

  const nD = countChar(token, '.');
  const nC = countChar(token, ',');
  if (nD > 1) return fail('INVALID_FORMAT', 'Several decimal points');
  let conf = 95;
  const issues: Issue[] = [];
  let intPart: string; let dec: string;
  if (nD === 1) {
    const idx = token.indexOf('.');
    intPart = token.slice(0, idx); dec = token.slice(idx + 1);
    if (nC > 0) {
      const groups = intPart.split(',');
      for (const g of groups) if (!isDigits(g)) return fail('INVALID_FORMAT', 'Comma in a wrong place');
      if (classifyGroups(groups) === null) { conf = 40; issues.push(mkIssue('ODD_GROUPING', 'Odd digit grouping')); }
      intPart = groups.join('');
    }
  } else if (nC > 0) {
    const groups = token.split(',');
    for (const g of groups) if (!isDigits(g)) return fail('INVALID_FORMAT', 'Comma in a wrong place');
    if (nC === 1 && groups[1].length !== 3) {
      intPart = groups[0]; dec = groups[1]; conf = 50;
      issues.push(mkIssue('COMMA_DECIMAL', 'Comma read as decimal point; please check'));
    } else {
      if (classifyGroups(groups) === null) { conf = 40; issues.push(mkIssue('ODD_GROUPING', 'Odd digit grouping')); }
      intPart = groups.join(''); dec = '';
    }
  } else {
    intPart = token; dec = '';
  }
  if (dec !== '' && !isDigits(dec)) return fail('INVALID_FORMAT', 'Bad decimals');
  if (intPart === '' && dec === '') return fail('NOT_A_NUMBER', 'No quantity found');

  const dec3 = (dec + '000').slice(0, 3);
  let milli = digitsToSafeInt((intPart === '' ? '0' : intPart) + dec3);
  if (milli === null) return fail('OVERFLOW', 'Quantity is larger than the safe limit');
  if (dec.length > 3 && !allZeros(dec.slice(3))) {
    if (dec[3] >= '5') milli += 1;
    conf = Math.min(conf, 60);
    issues.push(mkIssue('ROUNDED', 'More than 3 decimals; rounded half-up to 3'));
  }
  if (!Number.isSafeInteger(milli)) return fail('OVERFLOW', 'Quantity is larger than the safe limit');
  return { qtyMilli: neg === 1 && milli !== 0 ? -milli : milli, unit, confidence: conf, issues };
}

/**
 * Tax percent to basis points: '18%' -> 1800, '2.5 %' -> 250, '0.25%' -> 25,
 * '9' -> 900 (a bare number in a percent column). Above 100% is refused.
 */
export function parseRateBp(text: string): RateParse {
  const fail = (code: string, message: string): RateParse =>
    ({ bp: null, confidence: 0, issues: [mkIssue(code, message)] });
  let s = normalizeText(text);
  let hasPct = false;
  if (s.endsWith('%')) { hasPct = true; s = s.slice(0, -1).trim(); }
  if (s.startsWith('+')) s = s.slice(1).trim();
  if (s.startsWith('-') || s.startsWith('−')) return fail('NEGATIVE_RATE', 'A tax rate cannot be negative');
  if (s === '') return fail('EMPTY', 'No rate found');
  for (const c of s) {
    if (!(isDigitChar(c) || c === '.' || c === ',')) return fail('INVALID_FORMAT', 'Unexpected character in a rate');
  }
  let conf = hasPct ? 95 : 90;
  const issues: Issue[] = [];
  const nC = countChar(s, ',');
  if (nC > 0) {
    if (nC > 1 || countChar(s, '.') > 0) return fail('INVALID_FORMAT', 'Bad separators in a rate');
    s = s.replace(',', '.');
    conf = 50;
    issues.push(mkIssue('COMMA_DECIMAL', 'Comma read as decimal point; please check'));
  }
  if (countChar(s, '.') > 1) return fail('INVALID_FORMAT', 'Several decimal points');
  const idx = s.indexOf('.');
  const intPart = idx < 0 ? s : s.slice(0, idx);
  const dec = idx < 0 ? '' : s.slice(idx + 1);
  if (intPart === '' && dec === '') return fail('NOT_A_NUMBER', 'No rate found');
  if (dec.length > 2 && !allZeros(dec.slice(2))) return fail('TOO_MANY_DECIMALS', 'More than two decimals in a rate');
  const bp = digitsToSafeInt((intPart === '' ? '0' : intPart) + (dec + '00').slice(0, 2));
  if (bp === null || bp > 10000) return fail('RATE_TOO_HIGH', 'A rate above 100% is not accepted');
  return { bp, confidence: conf, issues };
}
