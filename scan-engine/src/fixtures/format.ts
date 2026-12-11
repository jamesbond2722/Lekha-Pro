// src/fixtures/format.ts
// Turns truth values (integers, ISO dates) into the TEXT a bill would print. Integer string work only.
import { formatPaise } from '../core/money.ts';
import { parseIso } from '../core/dates.ts';
import type { BillStyle, DateFormat } from './style.ts';

const pad2 = (n: number): string => (n < 10 ? '0' : '') + String(n);

export function fmtMoney(p: number, numberFormat: 'indian' | 'plain'): string {
  const neg = p < 0, a = neg ? -p : p;
  let body: string;
  if (numberFormat === 'indian') body = formatPaise(a);
  else { const s = String(a).padStart(3, '0'); body = s.slice(0, -2) + '.' + s.slice(-2); }
  return neg ? '-' + body : body;
}

/** qtyMilli -> '10' / '10.00' / '2.25' / '2.250' depending on style. */
export function fmtQty(q: number, withDecimals: boolean): string {
  const neg = q < 0, a = neg ? -q : q;
  const whole = (a - (a % 1000)) / 1000;
  const frac = String(a % 1000).padStart(3, '0');
  let body: string;
  if (withDecimals) body = a % 1000 === 0 ? `${whole}.00` : `${whole}.${frac}`;
  else body = a % 1000 === 0 ? String(whole) : `${whole}.${frac.replace(/0+$/, '')}`;
  return neg ? '-' + body : body;
}

/** basis points -> '18' / '2.5' / '0.25' (no percent sign) */
export function fmtBp(bp: number): string {
  const whole = (bp - (bp % 100)) / 100;
  const frac = String(bp % 100).padStart(2, '0').replace(/0+$/, '');
  return frac === '' ? String(whole) : `${whole}.${frac}`;
}
export const fmtRate = (bp: number, style: Pick<BillStyle, 'percentSign'>): string => fmtBp(bp) + (style.percentSign ? '%' : '');

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function ordinal(d: number): string {
  if (d % 100 >= 11 && d % 100 <= 13) return `${d}th`;
  return `${d}${d % 10 === 1 ? 'st' : d % 10 === 2 ? 'nd' : d % 10 === 3 ? 'rd' : 'th'}`;
}
export function fmtDate(iso: string, f: DateFormat): string {
  const p = parseIso(iso);
  if (!p) throw new RangeError(`fmtDate: bad ISO date ${iso}`);
  const mon3 = (MONTHS_LONG[p.m - 1] as string).slice(0, 3);
  switch (f) {
    case 'slash': return `${pad2(p.d)}/${pad2(p.m)}/${p.y}`;
    case 'dashShort': return `${pad2(p.d)}-${pad2(p.m)}-${pad2(p.y % 100)}`;
    case 'dotted': return `${pad2(p.d)}.${pad2(p.m)}.${pad2(p.y % 100)}`;
    case 'monShort': return `${p.d}-${mon3}-${pad2(p.y % 100)}`;
    case 'long': return `${p.d} ${mon3} ${p.y}`;
    case 'ordinal': return `${ordinal(p.d)} ${MONTHS_LONG[p.m - 1]} ${p.y}`;
    default: return iso;
  }
}
