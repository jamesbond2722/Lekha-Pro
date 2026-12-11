/**
 * Tally-style keyboard date & period parser for Indian accounting screens.
 *
 * Accepts shortcuts such as:
 *  - "5"                -> 5th of the reference date's month
 *  - "05-06"            -> 5 Jun in the reference Indian financial year (Apr-Mar)
 *  - "05062026"         -> 2026-06-05 (DDMMYYYY or DDMMYY)
 *  - "5/6/26"           -> 2026-06-05
 *  - "5-Jun-2026"       -> 2026-06-05
 *  - "a23" / "apr23"    -> 2023-04-01 (start) or 2023-04-30 (end)
 *  - "m24" / "mar24"    -> 2024-03-01 (start) or 2024-03-31 (end)
 *  - "t" / "+" / "+7"   -> reference date / offset by days
 *  - "a23 m24" / "fy23" -> full FY pair { from: '2023-04-01', to: '2024-03-31' }
 */

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12
};

const SHORT_MONTH_CODES: Record<string, number> = {
  j: 1, f: 2, m: 3, a: 4, my: 5, jn: 6, jl: 7, au: 8, ag: 8, s: 9, o: 10, n: 11, d: 12,
  ...MONTHS
};

const pad = (n: number) => String(n).padStart(2, '0');

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function expandTwoDigitYear(yy: number): number {
  return yy <= 69 ? 2000 + yy : 1900 + yy;
}

function refParts(referenceIsoDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((referenceIsoDate || '').trim());
  if (match) {
    return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

function resolveYearInFinancialYear(month: number, refYear: number, refMonth: number): number {
  const fyStartYear = refMonth >= 4 ? refYear : refYear - 1;
  return month >= 4 ? fyStartYear : fyStartYear + 1;
}

function toIsoIfValid(year: number, month: number, day: number): string | null {
  return isValidCalendarDate(year, month, day) ? `${year}-${pad(month)}-${pad(day)}` : null;
}

function addDaysIso(isoDate: string, delta: number): string {
  const { year, month, day } = refParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export function parseSmartDate(
  raw: string,
  referenceIsoDate: string,
  edge: 'start' | 'end' = 'start'
): string | null {
  const text = (raw || '').trim();
  if (!text) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (isoMatch) {
    return toIsoIfValid(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const ref = refParts(referenceIsoDate);
  const lower = text.toLowerCase();

  // Relative shortcuts: "t" / "today", "y", "+", "-", "+7", "-3"
  if (lower === 't' || lower === 'today') {
    return toIsoIfValid(ref.year, ref.month, ref.day);
  }
  if (lower === 'y' || lower === 'yesterday') {
    return addDaysIso(`${ref.year}-${pad(ref.month)}-${pad(ref.day)}`, -1);
  }
  if (lower === '+' || lower === '-') {
    return addDaysIso(`${ref.year}-${pad(ref.month)}-${pad(ref.day)}`, lower === '+' ? 1 : -1);
  }
  const relMatch = /^([+-])(\d{1,4})$/.exec(lower);
  if (relMatch) {
    const delta = (relMatch[1] === '-' ? -1 : 1) * Number(relMatch[2]);
    return addDaysIso(`${ref.year}-${pad(ref.month)}-${pad(ref.day)}`, delta);
  }

  // Month-year shorthand: "a23", "m24", "apr23", "mar-24", "apr 2023"
  const myMatch = /^([a-z]{1,9})[-\s/]?(\d{2}|\d{4})$/.exec(lower);
  if (myMatch) {
    const mKey = myMatch[1];
    const resolvedMonth =
      SHORT_MONTH_CODES[mKey] ?? (mKey.length >= 3 ? MONTHS[mKey.slice(0, 3)] : undefined);
    if (resolvedMonth) {
      const yNum = Number(myMatch[2]);
      const year = myMatch[2].length === 2 ? expandTwoDigitYear(yNum) : yNum;
      const day = edge === 'end' ? daysInMonth(year, resolvedMonth) : 1;
      return toIsoIfValid(year, resolvedMonth, day);
    }
  }

  // Digits-only shortcuts: "5", "05", "0506", "050626", "05062026"
  if (/^\d+$/.test(text)) {
    if (text.length <= 2) {
      return toIsoIfValid(ref.year, ref.month, Number(text));
    }
    if (text.length === 4) {
      const day = Number(text.slice(0, 2));
      const month = Number(text.slice(2, 4));
      return toIsoIfValid(resolveYearInFinancialYear(month, ref.year, ref.month), month, day);
    }
    if (text.length === 6) {
      const day = Number(text.slice(0, 2));
      const month = Number(text.slice(2, 4));
      const year = expandTwoDigitYear(Number(text.slice(4, 6)));
      return toIsoIfValid(year, month, day);
    }
    if (text.length === 8) {
      const day = Number(text.slice(0, 2));
      const month = Number(text.slice(2, 4));
      const year = Number(text.slice(4, 8));
      return toIsoIfValid(year, month, day);
    }
    return null;
  }

  // Separated formats: "5-6", "05/06/2026", "5.6.26", "5-Jun-2026", "5 Jun"
  const tokens = text.split(/[-/.\s]+/).filter(Boolean);
  if (tokens.length < 2 || tokens.length > 3) return null;

  const day = /^\d{1,2}$/.test(tokens[0]) ? Number(tokens[0]) : NaN;
  const monthToken = tokens[1].toLowerCase();
  const month = /^\d{1,2}$/.test(monthToken)
    ? Number(monthToken)
    : MONTHS[monthToken.slice(0, 3)] ?? NaN;

  if (Number.isNaN(day) || Number.isNaN(month)) return null;

  if (tokens.length === 2) {
    return toIsoIfValid(resolveYearInFinancialYear(month, ref.year, ref.month), month, day);
  }

  if (!/^\d{2,4}$/.test(tokens[2])) return null;
  const yearNum = Number(tokens[2]);
  const year = tokens[2].length === 2 ? expandTwoDigitYear(yearNum) : yearNum;
  return toIsoIfValid(year, month, day);
}

/**
 * Parses two-part accounting period shorthands like "A23 M24", "fy23",
 * "23-24", or "apr23 to mar24" into `{ from, to }` ISO dates.
 */
export function parseSmartPeriodPair(
  raw: string,
  referenceIsoDate: string
): { from: string; to: string } | null {
  const lower = (raw || '').trim().toLowerCase();
  if (!lower) return null;

  // "fy23", "fy 2023", "fy23-24", "23-24", "2023-24"
  const fyMatch = /^(?:fy\s*)?(\d{2}|\d{4})(?:\s*[-/]\s*(\d{2}|\d{4}))?$/.exec(lower);
  if (fyMatch && (lower.startsWith('fy') || fyMatch[2])) {
    const startRaw = Number(fyMatch[1]);
    const startYear = fyMatch[1].length === 2 ? expandTwoDigitYear(startRaw) : startRaw;
    const endYear = startYear + 1;
    if (startYear >= 1900 && startYear <= 2099) {
      return { from: `${startYear}-04-01`, to: `${endYear}-03-31` };
    }
  }

  // Two range tokens separated by space, "to", or "-" when first starts with letter/multi-part:
  // e.g. "a23 m24", "apr23 to mar24", "a23-m24"
  const pairTokens = lower.includes(' to ')
    ? lower.split(/\s+to\s+/)
    : lower.split(/\s+/);
  const parts =
    pairTokens.length === 2
      ? pairTokens
      : /^[a-z]+\d{2,4}-[a-z]+\d{2,4}$/.test(lower)
        ? lower.split('-')
        : null;

  if (!parts || parts.length !== 2) return null;
  const from = parseSmartDate(parts[0], referenceIsoDate, 'start');
  const to = parseSmartDate(parts[1], referenceIsoDate, 'end');
  if (from && to && from <= to) {
    return { from, to };
  }
  return null;
}

/** Displays ISO YYYY-MM-DD as DD-MM-YYYY for Indian keyboard entry. */
export function formatIsoForDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!match) return isoDate || '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}
