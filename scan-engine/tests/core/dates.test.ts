import { describe, test, expect } from 'vitest';
import {
  parseDate, isLeapYear, daysInMonth, isValidDate, parseIso, toDayNumber, fromDayNumber,
  compareDates, addDays, diffDays, isWithin, toIso,
} from '../../src/core/dates.ts';

const H = { fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09' };

function d(text: string) {
  return parseDate(text, H);
}

describe('parseDate unambiguous forms', () => {
  const OK: [string, string, string][] = [
    ['D9', '2026-11-05', '2026-11-05'],
    ['D9', '2026/11/05', '2026-11-05'],
    ['D9', '13/11/2026', '2026-11-13'],
    ['D9', '5-Nov-2026', '2026-11-05'],
    ['D9', '05-NOV-2026', '2026-11-05'],
    ['D9', '5 Nov 2026', '2026-11-05'],
    ['D9', '5th November 2026', '2026-11-05'],
    ['D9', '5th of November 2026', '2026-11-05'],
    ['D9', 'Nov 5, 2026', '2026-11-05'],
    ['D9', 'November 5th, 2026', '2026-11-05'],
    ['D9', 'Sept 3 2026', '2026-09-03'],
    ['D9', '2026 Nov 5', '2026-11-05'],
    ['D9', '13/11/2026 14:30', '2026-11-13'],
    ['D9', '05-Nov-2026 02:30 PM', '2026-11-05'],
    ['D9', '2026-11-05T10:15:00', '2026-11-05'],
    ['D9', '2026-11-05T10:15:00+05:30', '2026-11-05'],
    ['D9', '29/02/2028', '2028-02-29'],
    ['D9', '२५/१२/२०२६', '2026-12-25'],           // Devanagari digits
    ['D9', '٢٥/١٢/٢٠٢٦', '2026-12-25'],           // Arabic-Indic digits
    ['D9', '12/12/2026', '2026-12-12'],            // day and month equal: nothing to decide
    ['D9', '1-Jan-99', '1999-01-01'],
    ['D9', 'Date: 5 Nov 2026', '2026-11-05'],
    ['D9', 'Thursday, 5 November 2026', '2026-11-05'],
    ['D9', '  5   NOV   2026  ', '2026-11-05'],
    ['D9', '31 Dec 2026', '2026-12-31'],
  ];
  for (const [id, input, iso] of OK) {
    test(`${id} ${JSON.stringify(input)} -> ${iso}`, () => {
      const r = d(input);
      expect(r.date).toBe(iso);
      expect(r.status).toBe('ok');
      expect(r.alternatives[0].date).toBe(iso);
    });
  }
  test('D9 a date after today is still read (the verifier flags it later)', () => {
    expect(d('12/12/2026').date).toBe('2026-12-12');
    expect(d('25 Dec 2026').status).toBe('ok');
  });
  test('D9 two-digit year is read as 20xx with an info issue', () => {
    const r = d('5-Nov-26');
    expect(r.date).toBe('2026-11-05');
    expect(r.confidence).toBeLessThan(95);
    expect(r.issues[0].code).toBe('TWO_DIGIT_YEAR');
  });
  test('D9 two-digit year pivot: at most 10 years after today, else the 1900s', () => {
    expect(d('1-Jan-36').date).toBe('2036-01-01');
    expect(d('1-Jan-37').date).toBe('1937-01-01');
  });
  test('D9 a month-first-only date is read but flagged', () => {
    const r = d('12/31/2026');
    expect(r.date).toBe('2026-12-31');
    expect(r.issues[0].code).toBe('MONTH_FIRST');
    expect(r.confidence).toBeLessThan(90);
  });
  test('D9 a time of day does not change the date', () => {
    expect(d('2026-11-05 23:59').date).toBe('2026-11-05');
  });
});

describe('parseDate day and month ambiguity', () => {
  test('D9 both readings fit the year: low status, both kept, nothing decided silently', () => {
    const r = d('05/11/2026');
    expect(r.status).toBe('low');
    expect(r.date).toBe('2026-11-05');
    expect(r.alternatives.map((a) => a.date)).toEqual(['2026-11-05', '2026-05-11']);
    expect(r.issues[0].code).toBe('AMBIGUOUS_DAY_MONTH');
    expect(r.confidence).toBeLessThan(60);
  });
  test('D9 a time of day does not settle day versus month', () => {
    // An earlier draft expected status ok here. It must stay low: 14:30 says nothing about the order.
    const r = d('05/11/2026 14:30');
    expect(r.status).toBe('low');
    expect(r.alternatives).toHaveLength(2);
  });
  test('D9 5-11-26 and 05.11.2026 give the same ambiguity', () => {
    expect(d('5-11-26').alternatives).toHaveLength(2);
    expect(d('5-11-26').issues.map((i) => i.code)).toEqual(['AMBIGUOUS_DAY_MONTH', 'TWO_DIGIT_YEAR']);
    expect(d('05.11.2026').status).toBe('low');
  });
  test('D9 only one reading is inside the financial year: it wins', () => {
    const r = d('03/04/2026');
    expect(r.date).toBe('2026-04-03');
    expect(r.status).toBe('ok');
    expect(r.alternatives.map((a) => a.date)).toEqual(['2026-04-03', '2026-03-04']);
    expect(r.issues[0].code).toBe('DAY_MONTH_DECIDED');
  });
  test('D9 the day-first reading is in the future, so the month-first reading wins', () => {
    const r = d('10/12/2026');
    expect(r.date).toBe('2026-10-12');
    expect(r.status).toBe('ok');
    expect(r.alternatives.map((a) => a.date)).toEqual(['2026-10-12', '2026-12-10']);
  });
  test('D9 neither reading fits: low, day-first primary, both kept', () => {
    const r = d('03/04/2020');
    expect(r.status).toBe('low');
    expect(r.date).toBe('2020-04-03');
    expect(r.alternatives).toHaveLength(2);
  });
  test('D9 one reading is in the financial year but in the future, the other is outside it: low', () => {
    // 03/12/2027: 3 Dec 2027 is outside the year; 12 Mar 2027 is inside but after today. Neither fully fits.
    const r = d('03/12/2027');
    expect(r.status).toBe('low');
    expect(r.date).toBe('2027-03-12');
  });
  test('D9 the best reading is always the first alternative', () => {
    for (const t of ['05/11/2026', '03/04/2026', '10/12/2026', '03/04/2020', '5-11-26']) {
      const r = d(t);
      expect(r.alternatives[0].date).toBe(r.date);
      expect(r.alternatives[0].confidence).toBe(r.confidence);
    }
  });
  test('D9 a bad financial year hint never throws and never decides silently', () => {
    const r = parseDate('05/11/2026', { fyStart: 'x', fyEnd: 'y', today: 'z' });
    expect(r.status).toBe('low');
    expect(r.alternatives).toHaveLength(2);
  });
});

describe('parseDate refusals', () => {
  const BAD: [string, string, string][] = [
    ['D9', '', 'EMPTY'],
    ['D9', '   ', 'EMPTY'],
    ['D9', 'abc', 'NOT_A_DATE'],
    ['D9', 'yesterday', 'NOT_A_DATE'],
    ['D9', '31/02/2026', 'INVALID_DATE'],
    ['D9', '29/02/2027', 'INVALID_DATE'],
    ['D9', '31 Apr 2026', 'INVALID_DATE'],
    ['D9', '0/0/0000', 'INVALID_DATE'],
    ['D9', '99/99/9999', 'INVALID_DATE'],
    ['D9', '5-Nov-1800', 'INVALID_DATE'],
    ['D9', '2026-13-45', 'INVALID_DATE'],
    ['D9', '12/2026', 'PARTIAL_DATE'],
    ['D9', 'Nov 2026', 'PARTIAL_DATE'],
    ['D9', '5 Nov', 'PARTIAL_DATE'],
    ['D9', '05/11/2026 and 06/11/2026', 'NOT_A_DATE'],
    ['D9', 'Invoice 5 Nov 2026', 'NOT_A_DATE'],
    ['D9', '5 Nowember 2026', 'NOT_A_DATE'],
    ['D9', '5 \u0c85\u0c95\u0ccd\u0c9f\u0ccb 2026', 'NOT_A_DATE'],
  ];
  for (const [id, input, code] of BAD) {
    test(`${id} ${JSON.stringify(input)} -> ${code}`, () => {
      const r = d(input);
      expect(r.date).toBeNull();
      expect(r.status).toBe('missing');
      expect(r.confidence).toBe(0);
      expect(r.alternatives).toEqual([]);
      expect(r.issues[0].code).toBe(code);
    });
  }
  test('D9 a very long text is refused quickly', () => {
    const r = d('5 Nov 2026 '.repeat(20000));
    expect(r.date).toBeNull();
  });
});

describe('calendar helpers', () => {
  test('isLeapYear', () => {
    expect([1900, 2000, 2024, 2026, 2100].map(isLeapYear)).toEqual([false, true, true, false, false]);
  });
  test('daysInMonth', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  test('isValidDate and parseIso are strict', () => {
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-2-9')).toBe(false);
    expect(isValidDate('1899-12-31')).toBe(false);
    expect(isValidDate('2101-01-01')).toBe(false);
    expect(isValidDate('')).toBe(false);
    expect(parseIso('2026-12-09')).toEqual({ y: 2026, m: 12, d: 9 });
    expect(parseIso('2026-12-09 ')).toBeNull();
  });
  test('toIso pads', () => {
    expect(toIso(2026, 3, 4)).toBe('2026-03-04');
    expect(toIso(999, 1, 1)).toBe('0999-01-01');
  });
  test('toDayNumber known values', () => {
    expect(toDayNumber('1970-01-01')).toBe(0);
    expect(toDayNumber('1970-01-02')).toBe(1);
    expect(toDayNumber('1969-12-31')).toBe(-1);
    expect(toDayNumber('2000-03-01')).toBe(11017);
    expect(toDayNumber('2026-12-09')).toBe(20796);
    expect(() => toDayNumber('2026-02-30')).toThrow(RangeError);
  });
  test('fromDayNumber is the exact inverse of toDayNumber for every day from 1900 to 2100', () => {
    let n = toDayNumber('1900-01-01');
    const last = toDayNumber('2100-12-31');
    let prev = '';
    for (; n <= last; n++) {
      const s = fromDayNumber(n);
      if (toDayNumber(s) !== n) throw new Error('round trip failed at ' + n + ' ' + s);
      if (prev !== '' && !(s > prev)) throw new Error('not increasing at ' + s);
      prev = s;
    }
    expect(n).toBe(last + 1);
  });
  test('compareDates', () => {
    expect(compareDates('2026-01-01', '2026-01-02')).toBe(-1);
    expect(compareDates('2026-01-02', '2026-01-01')).toBe(1);
    expect(compareDates('2026-01-01', '2026-01-01')).toBe(0);
    expect(() => compareDates('bad', '2026-01-01')).toThrow(RangeError);
  });
  test('addDays crosses months, years and leap days', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-09', 0)).toBe('2026-12-09');
    expect(addDays('2026-12-09', 365)).toBe('2027-12-09');
  });
  test('addDays refuses bad input and results outside 1900..2100', () => {
    expect(() => addDays('2026-12-09', 1.5)).toThrow(RangeError);
    expect(() => addDays('2026-12-09', NaN)).toThrow(RangeError);
    expect(() => addDays('nope', 1)).toThrow(RangeError);
    expect(() => addDays('2100-12-31', 1)).toThrow(RangeError);
    expect(() => addDays('1900-01-01', -1)).toThrow(RangeError);
  });
  test('diffDays is positive when the second date is later', () => {
    expect(diffDays('2026-12-09', '2026-12-12')).toBe(3);
    expect(diffDays('2026-12-12', '2026-12-09')).toBe(-3);
    expect(diffDays('2026-04-01', '2027-03-31')).toBe(364);
    expect(diffDays('2028-01-01', '2029-01-01')).toBe(366);
    expect(() => diffDays('x', '2026-01-01')).toThrow(RangeError);
  });
  test('addDays and diffDays agree (seeded values)', () => {
    let seed = 12345;
    const next = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed; };
    for (let i = 0; i < 300; i++) {
      const start = fromDayNumber(toDayNumber('1950-01-01') + (next() % 36500));
      const n = (next() % 4000) - 2000;
      expect(diffDays(start, addDays(start, n))).toBe(n);
    }
  });
  test('isWithin is inclusive and never throws', () => {
    expect(isWithin('2026-04-01', H.fyStart, H.fyEnd)).toBe(true);
    expect(isWithin('2027-03-31', H.fyStart, H.fyEnd)).toBe(true);
    expect(isWithin('2026-03-31', H.fyStart, H.fyEnd)).toBe(false);
    expect(isWithin('2027-04-01', H.fyStart, H.fyEnd)).toBe(false);
    expect(isWithin('bad', H.fyStart, H.fyEnd)).toBe(false);
    expect(isWithin('2026-05-05', 'bad', H.fyEnd)).toBe(false);
  });
});
