/**
 * The Indian financial year (1 April to 31 March) that a date falls in.
 * The Create Company wizard must start on the year the owner is working in,
 * never on a date typed into the code.
 */

export interface FinancialYearRange {
  start: string;
  end: string;
  label: string;
}

function pad(value: number): string {
  return String(value).padStart(4, '0');
}

/** `today` is an ISO date (YYYY-MM-DD). */
export function financialYearFor(today: string): FinancialYearRange {
  const [yearText, monthText] = String(today).split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    throw new Error(`Not a date: ${today}`);
  }
  const startYear = month >= 4 ? year : year - 1;
  const short = (y: number) => pad(y).slice(2);
  return {
    start: `${startYear}-04-01`,
    end: `${startYear + 1}-03-31`,
    label: `${startYear}-${short(startYear + 1)}`
  };
}

/** Today's date on this computer, as YYYY-MM-DD (local time, not UTC). */
export function todayIso(now: Date = new Date()): string {
  return `${pad(now.getFullYear())}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}
