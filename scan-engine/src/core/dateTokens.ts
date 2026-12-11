// src/core/dateTokens.ts
// Helpers for dates.ts: strip a time of day, then cut the rest into number and month-name tokens.
// Pure text work. Added in S0 batch 2 to keep dates.ts under 300 lines.

const MONTH_LIST: string[][] = [
  ['jan', 'january'], ['feb', 'february'], ['mar', 'march'], ['apr', 'april'], ['may'], ['jun', 'june'],
  ['jul', 'july'], ['aug', 'august'], ['sep', 'sept', 'september'], ['oct', 'october'],
  ['nov', 'november'], ['dec', 'december'],
];
const MONTHS = new Map<string, number>();
MONTH_LIST.forEach((names, i) => { for (const n of names) MONTHS.set(n, i + 1); });

const ORDINALS = new Set(['st', 'nd', 'rd', 'th']);
// Words that may sit around a date and carry no meaning (labels, weekdays).
const IGNORED = new Set([
  'of', 'the', 'on', 'dated', 'date', 'dt',
  'mon', 'monday', 'tue', 'tues', 'tuesday', 'wed', 'wednesday', 'thu', 'thur', 'thurs', 'thursday',
  'fri', 'friday', 'sat', 'saturday', 'sun', 'sunday',
]);

export type DateToken = { t: 'n'; v: string } | { t: 'm'; v: number };

/**
 * Removes a time of day: ' 14:30', ' 02:30 PM', 'T10:15:00', 'T10:15:00Z', 'T10:15:00+05:30'.
 * Expects lower-case text.
 */
export function stripTime(s: string): string {
  return s.replace(/[t\s]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:?\d{2})?(?:\s?[ap]m)?/g, ' ');
}

/**
 * Numbers (as digit strings) and month names, in order. Ordinal endings (5th), 'of' and weekdays are
 * dropped. Returns null when any other word is present: unknown words are never ignored.
 * Expects normalised, lower-case text (ASCII digits).
 */
export function tokenizeDate(s: string): DateToken[] | null {
  const out: DateToken[] = [];
  const re = /[0-9]+|[\p{L}\p{M}]+/gu;
  let lastWasNumber = false;
  for (const m of s.matchAll(re)) {
    const w = m[0];
    const c = w.charCodeAt(0);
    if (c >= 48 && c <= 57) {
      out.push({ t: 'n', v: w });
      lastWasNumber = true;
      continue;
    }
    const wasNumber = lastWasNumber;
    lastWasNumber = false;
    const mon = MONTHS.get(w);
    if (mon !== undefined) { out.push({ t: 'm', v: mon }); continue; }
    if (ORDINALS.has(w) && wasNumber) continue;
    if (IGNORED.has(w)) continue;
    return null;
  }
  return out;
}
