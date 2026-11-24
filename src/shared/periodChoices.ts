/**
 * Date ranges for the Change Period window (Design D2.1, Phase N2).
 *
 * Pure functions on ISO dates (YYYY-MM-DD) so they can be tested without a
 * screen. The Indian financial year runs 1 April to 31 March.
 */

export interface DateRange {
  from: string;
  to: string;
}

export interface PeriodChoice {
  id: string;
  label: string;
  range: (referenceDate: string) => DateRange;
}

const pad = (value: number) => String(value).padStart(2, '0');

const iso = (year: number, month: number, day: number) => `${year}-${pad(month)}-${pad(day)}`;

/** Last calendar day of a month (month is 1 to 12). */
export const lastDayOfMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

function parts(referenceDate: string): { year: number; month: number; day: number } {
  const [year, month, day] = referenceDate.split('-').map(Number);
  if (!year || !month || !day) throw new Error(`"${referenceDate}" is not a date.`);
  return { year, month, day };
}

/** Number of days in the range, counting both ends. */
export function daysInclusive(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00`).getTime();
  const end = new Date(`${to}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86_400_000) + 1);
}

function monthRange(year: number, month: number): DateRange {
  return { from: iso(year, month, 1), to: iso(year, month, lastDayOfMonth(year, month)) };
}

function financialYearStart(referenceDate: string): number {
  const { year, month } = parts(referenceDate);
  return month >= 4 ? year : year - 1;
}

export const PERIOD_CHOICES: PeriodChoice[] = [
  {
    id: 'today',
    label: 'Today',
    range: (ref) => ({ from: ref, to: ref })
  },
  {
    id: 'this_month',
    label: 'This month',
    range: (ref) => {
      const { year, month } = parts(ref);
      return monthRange(year, month);
    }
  },
  {
    id: 'last_month',
    label: 'Last month',
    range: (ref) => {
      const { year, month } = parts(ref);
      return month === 1 ? monthRange(year - 1, 12) : monthRange(year, month - 1);
    }
  },
  {
    id: 'this_quarter',
    label: 'This quarter',
    range: (ref) => {
      const { year, month } = parts(ref);
      // Indian quarters start in April: Apr-Jun, Jul-Sep, Oct-Dec, Jan-Mar.
      const startMonth = ((Math.floor((month - 4 + 12) / 3) * 3 + 4 - 1) % 12) + 1;
      const startYear = startMonth <= month ? year : year - 1;
      const endMonth = startMonth + 2;
      return {
        from: iso(startYear, startMonth, 1),
        to: endMonth > 12 ? iso(startYear + 1, endMonth - 12, lastDayOfMonth(startYear + 1, endMonth - 12)) : iso(startYear, endMonth, lastDayOfMonth(startYear, endMonth))
      };
    }
  },
  {
    id: 'last_quarter',
    label: 'Last quarter',
    range: (ref) => PERIOD_CHOICES.find((c) => c.id === 'this_quarter')!.range(shiftMonths(ref, -3))
  },
  {
    id: 'first_half',
    label: 'First half of the year',
    range: (ref) => {
      const startYear = financialYearStart(ref);
      return { from: iso(startYear, 4, 1), to: iso(startYear, 9, 30) };
    }
  },
  {
    id: 'second_half',
    label: 'Second half of the year',
    range: (ref) => {
      const startYear = financialYearStart(ref);
      return { from: iso(startYear, 10, 1), to: iso(startYear + 1, 3, 31) };
    }
  },
  {
    id: 'this_fy',
    label: 'This financial year',
    range: (ref) => {
      const startYear = financialYearStart(ref);
      return { from: iso(startYear, 4, 1), to: iso(startYear + 1, 3, 31) };
    }
  },
  {
    id: 'last_fy',
    label: 'Last financial year',
    range: (ref) => {
      const startYear = financialYearStart(ref) - 1;
      return { from: iso(startYear, 4, 1), to: iso(startYear + 1, 3, 31) };
    }
  }
];

/** Move a date by whole months, keeping the day where the month allows it. */
export function shiftMonths(referenceDate: string, months: number): string {
  const { year, month, day } = parts(referenceDate);
  const zeroBased = month - 1 + months;
  const newYear = year + Math.floor(zeroBased / 12);
  const newMonth = ((zeroBased % 12) + 12) % 12 + 1;
  const newDay = Math.min(day, lastDayOfMonth(newYear, newMonth));
  return iso(newYear, newMonth, newDay);
}

/** True when both dates are real and ordered. */
export function isValidRange(from: string, to: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return false;
  return from <= to;
}
