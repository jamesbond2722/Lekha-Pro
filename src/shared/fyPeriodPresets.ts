/**
 * LekhaPro: Phase P24 — 1-Click Indian Financial Year Period Presets (F2)
 * Computes Today, This Month, Last Month, Q1–Q4 (Apr–Mar), and Full FY ranges.
 */

export interface FyPeriodPreset {
  id: string;
  label: string;
  fromDate: string;
  toDate: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function lastDayOfMonth(year: number, month1To12: number): string {
  const d = new Date(year, month1To12, 0);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function buildIndianFyPeriodPresets(referenceIsoDate: string): FyPeriodPreset[] {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(referenceIsoDate)
    ? referenceIsoDate
    : new Date().toISOString().slice(0, 10);
  const [yStr, mStr] = safe.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const fyStartYear = month >= 4 ? year : year - 1;
  const fyEndYear = fyStartYear + 1;

  const prevMonthYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;

  return [
    { id: 'today', label: 'Today', fromDate: safe, toDate: safe },
    {
      id: 'this_month',
      label: 'This Month',
      fromDate: `${year}-${pad2(month)}-01`,
      toDate: lastDayOfMonth(year, month)
    },
    {
      id: 'last_month',
      label: 'Last Month',
      fromDate: `${prevMonthYear}-${pad2(prevMonth)}-01`,
      toDate: lastDayOfMonth(prevMonthYear, prevMonth)
    },
    { id: 'q1', label: 'Q1 (Apr–Jun)', fromDate: `${fyStartYear}-04-01`, toDate: `${fyStartYear}-06-30` },
    { id: 'q2', label: 'Q2 (Jul–Sep)', fromDate: `${fyStartYear}-07-01`, toDate: `${fyStartYear}-09-30` },
    { id: 'q3', label: 'Q3 (Oct–Dec)', fromDate: `${fyStartYear}-10-01`, toDate: `${fyStartYear}-12-31` },
    { id: 'q4', label: 'Q4 (Jan–Mar)', fromDate: `${fyEndYear}-01-01`, toDate: `${fyEndYear}-03-31` },
    {
      id: 'full_fy',
      label: `Full FY ${fyStartYear}-${String(fyEndYear).slice(-2)}`,
      fromDate: `${fyStartYear}-04-01`,
      toDate: `${fyEndYear}-03-31`
    }
  ];
}
