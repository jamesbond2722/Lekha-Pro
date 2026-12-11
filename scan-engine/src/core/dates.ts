// src/core/dates.ts
// Date parsing and calendar maths on plain 'YYYY-MM-DD' text. Integer maths only.
// Never reads the machine clock or timezone: today is always passed in.

import type { Issue, IsoDate } from './types.ts';
import { normalizeText } from './text.ts';
import { stripTime, tokenizeDate } from './dateTokens.ts';
import type { DateToken } from './dateTokens.ts';

export interface Ymd { y: number; m: number; d: number }
export interface DateHint { fyStart: IsoDate; fyEnd: IsoDate; today: IsoDate }
export interface DateReading { date: IsoDate; confidence: number }
export interface DateParse {
  date: IsoDate | null;          // best reading, or null when no valid date was found
  confidence: number;            // 0..100
  status: 'ok' | 'low' | 'missing';
  alternatives: DateReading[];   // ALL valid readings, best first (the first equals `date`)
  issues: Issue[];
}

// ---------- calendar helpers ----------

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
}

function validYmd(y: number, m: number, d: number): boolean {
  return y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

function pad(n: number, w: number): string {
  let s = String(n);
  while (s.length < w) s = '0' + s;
  return s;
}

export function toIso(y: number, m: number, d: number): IsoDate {
  return pad(y, 4) + '-' + pad(m, 2) + '-' + pad(d, 2);
}

/** Strict 'YYYY-MM-DD' that is a real calendar date (years 1900..2100), else null. */
export function parseIso(s: string): Ymd | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  return validYmd(y, m, d) ? { y, m, d } : null;
}

export function isValidDate(s: string): boolean {
  return parseIso(s) !== null;
}

/** Days since 1970-01-01 (can be negative). Throws RangeError for an invalid date. */
export function toDayNumber(iso: IsoDate): number {
  const p = parseIso(iso);
  if (p === null) throw new RangeError('Invalid date: ' + iso);
  const y = p.m <= 2 ? p.y - 1 : p.y;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = p.m > 2 ? p.m - 3 : p.m + 9;
  const doy = Math.floor((153 * mp + 2) / 5) + p.d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function fromDayNumber(n: number): IsoDate {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return toIso(y, m, d);
}

/** -1, 0 or 1. Throws RangeError for an invalid date. */
export function compareDates(a: IsoDate, b: IsoDate): -1 | 0 | 1 {
  const x = toDayNumber(a);
  const y = toDayNumber(b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Moves a date by a whole number of days (negative goes back). Throws RangeError for an invalid
 *  date, a non-integer n, or a result outside the years 1900..2100. */
export function addDays(iso: IsoDate, n: number): IsoDate {
  if (!Number.isSafeInteger(n)) throw new RangeError('addDays needs a whole number of days');
  const r = fromDayNumber(toDayNumber(iso) + n);
  if (parseIso(r) === null) throw new RangeError('Date out of range (1900..2100): ' + r);
  return r;
}

/** Days from a to b (positive when b is later). Throws RangeError for an invalid date. */
export function diffDays(a: IsoDate, b: IsoDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

/** True when start <= date <= end. Never throws: any invalid date gives false. */
export function isWithin(date: IsoDate, start: IsoDate, end: IsoDate): boolean {
  if (!isValidDate(date) || !isValidDate(start) || !isValidDate(end)) return false;
  return toDayNumber(start) <= toDayNumber(date) && toDayNumber(date) <= toDayNumber(end);
}

// ---------- parsing ----------

function mk(code: string, message: string, severity: Issue['severity'] = 'warn'): Issue {
  return { code, severity, message };
}

function missing(code: string, message: string): DateParse {
  return { date: null, confidence: 0, status: 'missing', alternatives: [], issues: [mk(code, message)] };
}

function num(s: string): number {
  return Number(s); // digit strings of at most 4 characters only (checked by the callers)
}

/** Two-digit year: the century that puts the year at most 10 years after today. 26 -> 2026, 99 -> 1999. */
function fullYear(yy: number, hint: DateHint): number {
  const t = parseIso(hint.today);
  if (t === null) return 2000 + yy;
  const c = t.y - (t.y % 100) + yy;
  return c > t.y + 10 ? c - 100 : c;
}

/** 3 = inside the financial year and not after today (a full fit). */
function fitScore(iso: IsoDate, hint: DateHint): number {
  const inFy = isWithin(iso, hint.fyStart, hint.fyEnd);
  const future = isValidDate(hint.today) && compareDates(iso, hint.today) === 1;
  return (inFy ? 2 : 0) + (future ? 0 : 1);
}

interface Shape { d: string; m: number | string; y: string; yearFirst: boolean; both: boolean }

/** Which token layouts we accept. `both` = day and month are both numbers, so their order is open. */
function shapeOf(toks: DateToken[]): Shape | null {
  const k = toks.map((t) => t.t).join('');
  const v = (i: number): string => String(toks[i].v);
  const small = (s: string): boolean => s.length <= 2;
  if (k === 'nnn') {
    if (v(0).length === 4 && small(v(1)) && small(v(2))) return { y: v(0), m: v(1), d: v(2), yearFirst: true, both: false };
    if (small(v(0)) && small(v(1)) && (v(2).length === 4 || v(2).length === 2)) return { d: v(0), m: v(1), y: v(2), yearFirst: false, both: true };
  } else if (k === 'nmn') {
    if (v(0).length === 4 && small(v(2))) return { y: v(0), m: toks[1].v, d: v(2), yearFirst: true, both: false };
    if (small(v(0)) && (v(2).length === 4 || v(2).length === 2)) return { d: v(0), m: toks[1].v, y: v(2), yearFirst: false, both: false };
  } else if (k === 'mnn') {
    if (small(v(1)) && (v(2).length === 4 || v(2).length === 2)) return { d: v(1), m: toks[0].v, y: v(2), yearFirst: false, both: false };
  }
  return null;
}

/**
 * Reads one date. Never decides a day/month clash silently:
 *  - both readings fit the financial year and are not after today -> status 'low', both kept;
 *  - exactly one fully fits -> that one wins (status 'ok', confidence 75) and both are kept;
 *  - neither fits -> status 'low', day-first first.
 * Two-digit years follow fullYear(); the reading is flagged TWO_DIGIT_YEAR. A time of day is ignored
 * and does not help decide day versus month. No day ('12/2026', 'Nov 2026') gives PARTIAL_DATE.
 */
export function parseDate(text: string, hint: DateHint): DateParse {
  const clean = normalizeText(text).toLowerCase();
  if (clean === '') return missing('EMPTY', 'The date is empty');
  if (parseIso(clean) !== null) return { date: clean, confidence: 100, status: 'ok', alternatives: [{ date: clean, confidence: 100 }], issues: [] };

  const toks = tokenizeDate(stripTime(clean));
  if (toks === null) return missing('NOT_A_DATE', 'The text contains words that are not part of a date');
  const kinds = toks.map((t) => t.t).join('');
  if (kinds === 'nn' || kinds === 'nm' || kinds === 'mn') return missing('PARTIAL_DATE', 'The date has no day or no year; none was guessed');
  const shape = shapeOf(toks);
  if (shape === null) return missing('NOT_A_DATE', 'The text is not a single recognisable date');

  const twoDigit = shape.y.length === 2;
  const y = twoDigit ? fullYear(num(shape.y), hint) : num(shape.y);
  const a = num(shape.d);
  const b = typeof shape.m === 'number' ? shape.m : num(shape.m);
  const readings: IsoDate[] = [];
  if (validYmd(y, b, a)) readings.push(toIso(y, b, a));            // day-first (or the only order)
  let monthFirstOnly = false;
  if (shape.both && a !== b && validYmd(y, a, b)) {                 // month-first
    if (readings.length === 0) monthFirstOnly = true;
    readings.push(toIso(y, a, b));
  }
  if (readings.length === 0) return missing('INVALID_DATE', 'Not a real calendar date');

  const issues: Issue[] = [];
  const yearIssue = twoDigit ? mk('TWO_DIGIT_YEAR', 'Two-digit year read as ' + y, 'info') : null;
  if (readings.length === 1) {
    let confidence = shape.both ? 95 : 98;
    if (monthFirstOnly) { confidence = 85; issues.push(mk('MONTH_FIRST', 'Only the month-first reading is a real date', 'info')); }
    if (yearIssue !== null) { issues.unshift(yearIssue); confidence = Math.min(confidence, 85); }
    return { date: readings[0], confidence, status: 'ok', alternatives: [{ date: readings[0], confidence }], issues };
  }

  // Two valid readings: day-first (readings[0]) and month-first (readings[1]).
  const sa = fitScore(readings[0], hint);
  const sb = fitScore(readings[1], hint);
  const swap = sb > sa;
  const best = swap ? readings[1] : readings[0];
  const other = swap ? readings[0] : readings[1];
  let status: 'ok' | 'low' = 'low';
  let c1 = 50; let c2 = 45;
  if (sa === sb) {
    if (sa < 3) { c1 = 40; c2 = 35; }
    issues.push(mk('AMBIGUOUS_DAY_MONTH', 'Day and month can be read two ways (' + best + ' or ' + other + '); please choose'));
  } else if (Math.max(sa, sb) === 3) {
    status = 'ok'; c1 = 75; c2 = 25;
    issues.push(mk('DAY_MONTH_DECIDED', 'Chose ' + best + ' because ' + other + ' is outside the financial year or in the future', 'info'));
  } else {
    c1 = 45; c2 = 30;
    issues.push(mk('AMBIGUOUS_DAY_MONTH', 'Day and month can be read two ways and neither fits the financial year well; please check'));
  }
  if (yearIssue !== null) { issues.push(yearIssue); c1 = Math.max(0, c1 - 10); }
  return { date: best, confidence: c1, status, alternatives: [{ date: best, confidence: c1 }, { date: other, confidence: c2 }], issues };
}
