// path: voice-engine/src/dates/spoken.ts
// Spoken date parsing for voice commands.

export interface SpokenDate {
  date: string | null;
  alternatives: { date: string; label: string }[];
  lowConfidence: boolean;
  issues: string[];
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
  ravivaar: 0, somvaar: 1, mangalvaar: 2, budhvaar: 3, guruvaar: 4, shukravaar: 5, shanivaar: 6,
  bhaanivaara: 0, somavaara: 1, mangalavaara: 2, budhavaara: 3, guruvaara: 4, shukravaara: 5, shanivaara: 6,
};

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8,
  september: 9, october: 10, november: 11, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const ORDINAL: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
  tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
  sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20,
  'twenty first': 21, 'twenty second': 22, 'twenty third': 23, 'twenty fourth': 24, 'twenty fifth': 25,
  'twenty sixth': 26, 'twenty seventh': 27, 'twenty eighth': 28, 'twenty ninth': 29, thirtieth: 30,
  'thirty first': 31,
};

export function parseSpokenDate(text: string, today: string): SpokenDate {
  const issues: string[] = [];
  const alternatives: { date: string; label: string }[] = [];
  const lower = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!lower) return { date: null, alternatives, lowConfidence: true, issues: ['empty'] };

  const todayDate = toDate(today);
  if (!todayDate) return { date: null, alternatives, lowConfidence: true, issues: ['bad_today'] };

  if (/\btoday\b|\baaj\b|\bindu\b/.test(lower)) return { date: today, alternatives, lowConfidence: false, issues };

  if (/\byesterday\b|\bninne\b/.test(lower)) {
    return { date: shift(todayDate, -1), alternatives, lowConfidence: false, issues };
  }

  // Hindi 'kal' means both yesterday and tomorrow; Kannada 'nale' means tomorrow.
  if (/\bkal\b/.test(lower)) {
    alternatives.push({ date: shift(todayDate, -1), label: 'kal = yesterday' });
    alternatives.push({ date: shift(todayDate, +1), label: 'kal = tomorrow' });
    issues.push('kal_ambiguous');
    return { date: null, alternatives, lowConfidence: true, issues };
  }
  if (/\bnale\b/.test(lower)) return { date: shift(todayDate, +1), alternatives, lowConfidence: false, issues };
  if (/\bpardhan\b|\bparson\b/.test(lower)) return { date: shift(todayDate, +2), alternatives, lowConfidence: false, issues };

  const wdMatch = lower.match(/\b(?:last|this|pichhle|is|kale|ee)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday|ravivaar|somvaar|mangalvaar|budhvaar|guruvaar|shukravaar|shanivaar|bhaanivaara|somavaara|mangalavaara|budhavaara|guruvaara|shukravaara|shanivaara)\b/);
  if (wdMatch) {
    const dir = wdMatch[0].split(' ')[0];
    const wd = WEEKDAYS[wdMatch[1]];
    return { date: nthWeekdayRelative(todayDate, wd, dir), alternatives, lowConfidence: false, issues };
  }

  const dmy = lower.match(/\b(\d{1,2})[\s\/.-]+(\d{1,2})[\s\/.-]+(\d{2,4})\b/);
  if (dmy) {
    const day = parseInt(dmy[1], 10);
    const month = parseInt(dmy[2], 10);
    const year = normalizeYear(parseInt(dmy[3], 10));
    if (validDate(year, month, day)) return { date: iso(year, month, day), alternatives, lowConfidence: false, issues };
    issues.push('bad_date');
    return { date: null, alternatives, lowConfidence: true, issues };
  }

  const dayMonth = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)(?:\s+(\d{2,4}))?\b/);
  if (dayMonth && MONTHS[dayMonth[2]] !== undefined) {
    const day = parseInt(dayMonth[1], 10);
    const month = MONTHS[dayMonth[2]];
    const year = dayMonth[3] ? normalizeYear(parseInt(dayMonth[3], 10)) : todayDate.getUTCFullYear();
    if (validDate(year, month, day)) return { date: iso(year, month, day), alternatives, lowConfidence: false, issues };
  }

  const monthDay = lower.match(/\b([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{2,4}))?\b/);
  if (monthDay && MONTHS[monthDay[1]] !== undefined) {
    const month = MONTHS[monthDay[1]];
    const day = parseInt(monthDay[2], 10);
    const year = monthDay[3] ? normalizeYear(parseInt(monthDay[3], 10)) : todayDate.getUTCFullYear();
    if (validDate(year, month, day)) return { date: iso(year, month, day), alternatives, lowConfidence: false, issues };
  }

  const ordMonth = lower.match(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|twenty first|twenty second|twenty third|twenty fourth|twenty fifth|twenty sixth|twenty seventh|twenty eighth|twenty ninth|thirtieth|thirty first)\s+(?:of\s+)?(?:this\s+|last\s+)?([a-z]+)\b/);
  if (ordMonth && MONTHS[ordMonth[2]] !== undefined) {
    const day = ORDINAL[ordMonth[1]];
    const month = MONTHS[ordMonth[2]];
    const year = /last/.test(ordMonth[0]) && month > todayDate.getUTCMonth() + 1 ? todayDate.getUTCFullYear() - 1 : todayDate.getUTCFullYear();
    if (validDate(year, month, day)) return { date: iso(year, month, day), alternatives, lowConfidence: false, issues };
  }

  issues.push('unparsed_date');
  return { date: null, alternatives, lowConfidence: true, issues };
}

function toDate(s: string): Date | null {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)));
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function shift(d: Date, days: number): string {
  const x = new Date(d.getTime() + days * 86400000);
  return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
}

function nthWeekdayRelative(today: Date, wd: number, dir: string): string {
  const delta = (today.getUTCDay() - wd + 7) % 7;
  let offset = -delta;
  if (dir === 'this' || dir === 'is' || dir === 'ee') offset = ((wd - today.getUTCDay()) + 7) % 7;
  return shift(today, offset === 0 && dir === 'last' ? -7 : offset);
}

function normalizeYear(y: number): number {
  if (y >= 100) return y;
  const now = new Date();
  const century = Math.floor(now.getUTCFullYear() / 100) * 100;
  const guess = century + y;
  const prev = century - 100 + y;
  return Math.abs(guess - now.getUTCFullYear()) < Math.abs(prev - now.getUTCFullYear()) ? guess : prev;
}

function validDate(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
