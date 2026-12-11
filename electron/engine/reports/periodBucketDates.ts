/**
 * LekhaPro: Phase 8A — Period Bucket Date Boundary Helpers
 * Pure UTC date arithmetic for Indian Financial Year (April 1 to March 31)
 * supporting Daily, Weekly (Monday/Sunday start), Fortnightly, Monthly,
 * Quarterly, Half-Yearly, and Yearly buckets.
 * Rule: Strictly <= 300 lines.
 */

export type PeriodGranularity =
  | 'daily'
  | 'weekly'
  | 'fortnightly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly';

export type WeekStartDay = 'monday' | 'sunday';

export interface DateBucketDef {
  bucketKey: string;
  bucketLabel: string;
  fromDate: string;
  toDate: string;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseIsoUtc(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatIsoUtc(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysUtc(d: Date, days: number): Date {
  const copy = new Date(d.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function lastDayOfMonthUtc(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function getIndianFyStartYear(year: number, monthIndex0: number): number {
  return monthIndex0 >= 3 ? year : year - 1;
}

export function buildPeriodBuckets(
  fromIso: string,
  toIso: string,
  granularity: PeriodGranularity,
  weekStart: WeekStartDay = 'monday'
): DateBucketDef[] {
  const start = parseIsoUtc(fromIso);
  const end = parseIsoUtc(toIso);
  if (!start || !end || start > end) return [];

  if (granularity === 'daily') {
    const out: DateBucketDef[] = [];
    let cur = new Date(start.getTime());
    let guard = 0;
    while (cur <= end && guard < 4000) {
      guard += 1;
      const iso = formatIsoUtc(cur);
      const dd = String(cur.getUTCDate()).padStart(2, '0');
      const mon = MONTH_SHORT[cur.getUTCMonth()];
      out.push({
        bucketKey: iso,
        bucketLabel: `${dd} ${mon} ${cur.getUTCFullYear()}`,
        fromDate: iso,
        toDate: iso
      });
      cur = addDaysUtc(cur, 1);
    }
    return out;
  }

  if (granularity === 'weekly') {
    const out: DateBucketDef[] = [];
    const dow = start.getUTCDay();
    const startOffset = weekStart === 'sunday' ? dow : (dow === 0 ? 6 : dow - 1);
    let weekStartDt = addDaysUtc(start, -startOffset);
    let guard = 0;
    while (weekStartDt <= end && guard < 600) {
      guard += 1;
      const weekEndDt = addDaysUtc(weekStartDt, 6);
      const clampedFrom = weekStartDt < start ? start : weekStartDt;
      const clampedTo = weekEndDt > end ? end : weekEndDt;
      const fIso = formatIsoUtc(clampedFrom);
      const tIso = formatIsoUtc(clampedTo);
      const fLabel = `${String(clampedFrom.getUTCDate()).padStart(2, '0')} ${MONTH_SHORT[clampedFrom.getUTCMonth()]}`;
      const tLabel = `${String(clampedTo.getUTCDate()).padStart(2, '0')} ${MONTH_SHORT[clampedTo.getUTCMonth()]} ${clampedTo.getUTCFullYear()}`;
      out.push({
        bucketKey: `W_${formatIsoUtc(weekStartDt)}`,
        bucketLabel: `${fLabel} – ${tLabel}`,
        fromDate: fIso,
        toDate: tIso
      });
      weekStartDt = addDaysUtc(weekStartDt, 7);
    }
    return out;
  }

  if (granularity === 'fortnightly' || granularity === 'monthly') {
    const out: DateBucketDef[] = [];
    let y = start.getUTCFullYear();
    let m = start.getUTCMonth();
    const endY = end.getUTCFullYear();
    const endM = end.getUTCMonth();
    let guard = 0;
    while ((y < endY || (y === endY && m <= endM)) && guard < 240) {
      guard += 1;
      const mm = String(m + 1).padStart(2, '0');
      const lastDay = lastDayOfMonthUtc(y, m);
      if (granularity === 'monthly') {
        const mStart = `${y}-${mm}-01`;
        const mEnd = `${y}-${mm}-${String(lastDay).padStart(2, '0')}`;
        out.push({
          bucketKey: `${y}-${mm}`,
          bucketLabel: `${MONTH_SHORT[m]} ${y}`,
          fromDate: mStart < fromIso ? fromIso : mStart,
          toDate: mEnd > toIso ? toIso : mEnd
        });
      } else {
        const halves: Array<{ half: 1 | 2; f: string; t: string; lbl: string }> = [
          { half: 1, f: `${y}-${mm}-01`, t: `${y}-${mm}-15`, lbl: `01–15 ${MONTH_SHORT[m]} ${y}` },
          { half: 2, f: `${y}-${mm}-16`, t: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`, lbl: `16–${String(lastDay).padStart(2, '0')} ${MONTH_SHORT[m]} ${y}` }
        ];
        for (const h of halves) {
          const hStart = parseIsoUtc(h.f)!;
          const hEnd = parseIsoUtc(h.t)!;
          if (hEnd < start || hStart > end) continue;
          out.push({
            bucketKey: `${y}-${mm}-F${h.half}`,
            bucketLabel: h.lbl,
            fromDate: hStart < start ? fromIso : h.f,
            toDate: hEnd > end ? toIso : h.t
          });
        }
      }
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
    return out;
  }

  const startFy = getIndianFyStartYear(start.getUTCFullYear(), start.getUTCMonth());
  const endFy = getIndianFyStartYear(end.getUTCFullYear(), end.getUTCMonth());
  const out: DateBucketDef[] = [];

  for (let fy = startFy; fy <= endFy; fy++) {
    const fyShort = `FY${String(fy).slice(-2)}-${String(fy + 1).slice(-2)}`;
    const defs: DateBucketDef[] =
      granularity === 'quarterly'
        ? [
            { bucketKey: `${fy}-Q1`, bucketLabel: `Q1 Apr–Jun ${fy}`, fromDate: `${fy}-04-01`, toDate: `${fy}-06-30` },
            { bucketKey: `${fy}-Q2`, bucketLabel: `Q2 Jul–Sep ${fy}`, fromDate: `${fy}-07-01`, toDate: `${fy}-09-30` },
            { bucketKey: `${fy}-Q3`, bucketLabel: `Q3 Oct–Dec ${fy}`, fromDate: `${fy}-10-01`, toDate: `${fy}-12-31` },
            { bucketKey: `${fy}-Q4`, bucketLabel: `Q4 Jan–Mar ${fy + 1}`, fromDate: `${fy + 1}-01-01`, toDate: `${fy + 1}-03-31` }
          ]
        : granularity === 'half_yearly'
          ? [
              { bucketKey: `${fy}-H1`, bucketLabel: `H1 Apr–Sep ${fyShort}`, fromDate: `${fy}-04-01`, toDate: `${fy}-09-30` },
              { bucketKey: `${fy}-H2`, bucketLabel: `H2 Oct–Mar ${fyShort}`, fromDate: `${fy}-10-01`, toDate: `${fy + 1}-03-31` }
            ]
          : [
              { bucketKey: `FY-${fy}`, bucketLabel: `FY ${fy}-${String(fy + 1).slice(-2)}`, fromDate: `${fy}-04-01`, toDate: `${fy + 1}-03-31` }
            ];

    for (const d of defs) {
      if (d.toDate < fromIso || d.fromDate > toIso) continue;
      out.push({
        bucketKey: d.bucketKey,
        bucketLabel: d.bucketLabel,
        fromDate: d.fromDate < fromIso ? fromIso : d.fromDate,
        toDate: d.toDate > toIso ? toIso : d.toDate
      });
    }
  }
  return out;
}

export function assignDateToBucketKey(
  isoDate: string,
  granularity: PeriodGranularity,
  weekStart: WeekStartDay = 'monday'
): string {
  if (granularity === 'daily') return isoDate;
  if (granularity === 'monthly') return isoDate.slice(0, 7);
  if (granularity === 'fortnightly') {
    const day = Number(isoDate.slice(8, 10)) || 1;
    return `${isoDate.slice(0, 7)}-F${day <= 15 ? 1 : 2}`;
  }
  if (granularity === 'weekly') {
    const d = parseIsoUtc(isoDate);
    if (!d) return '';
    const dow = d.getUTCDay();
    const offset = weekStart === 'sunday' ? dow : (dow === 0 ? 6 : dow - 1);
    return `W_${formatIsoUtc(addDaysUtc(d, -offset))}`;
  }
  const y = Number(isoDate.slice(0, 4));
  const m = (Number(isoDate.slice(5, 7)) || 4) - 1;
  const fy = getIndianFyStartYear(y, m);
  if (granularity === 'quarterly') {
    const q = m >= 3 && m <= 5 ? 1 : m >= 6 && m <= 8 ? 2 : m >= 9 && m <= 11 ? 3 : 4;
    return `${fy}-Q${q}`;
  }
  if (granularity === 'half_yearly') {
    const h = m >= 3 && m <= 8 ? 1 : 2;
    return `${fy}-H${h}`;
  }
  return `FY-${fy}`;
}
