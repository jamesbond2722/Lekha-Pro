/**
 * money.ts
 * ---------------------------------------------------------------------------
 * Single source of truth for currency display + rupee-string parsing.
 * Every `(paise/100).toFixed(2)` in the codebase becomes `formatPaise(paise)`.
 * Every `Math.round(rupeeString * 100)` becomes `parsePaiseFromRupeeString(s)`.
 *
 * Integer paise only — display is deterministic, parsing is exact.
 * ---------------------------------------------------------------------------
 */

export function formatPaise(paise: number): string {
  const n = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  const rawStr = rupees.toString();
  const rupeesStr = rawStr.length <= 3
    ? rawStr
    : rawStr.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + rawStr.slice(-3);
  return `${sign}\u20B9${rupeesStr}.${p.toString().padStart(2, '0')}`;
}

/**
 * Parse a rupee string into integer paise WITHOUT float multiplication.
 * Accepts:
 *   - "1234.56"        -> 123456
 *   - "1,234.56"       -> 123456
 *   - "\u20B91,234.56"      -> 123456
 *   - "1234"           -> 123400
 *   - "1234.5"         -> 123450  (left-padded to 2 dp)
 *   - ""               -> 0
 *   - "abc"            -> NaN
 *
 * Splits on `.`, pads the fraction to exactly 2 digits, drops further digits
 * (never rounds), so `0.005` -> 0 not 1. This is intentional: rounding rupee
 * inputs is an accountant's decision, not ours.
 */
export function parsePaiseFromRupeeString(raw: unknown): number {
  if (raw === null || raw === undefined) return 0;
  const s = String(raw).replace(/[\u20B9,\s]/g, '').trim();
  if (s === '' || s === '-') return 0;
  const negative = s.startsWith('-');
  const positive = negative ? s.slice(1) : s;
  const parts = positive.split('.');
  if (parts.length > 2) return Number.NaN;
  const intPart = parts[0];
  const fracPart = parts[1] ?? '';
  if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) return Number.NaN;
  const rupees = intPart === '' ? 0 : Number(intPart);
  if (!Number.isInteger(rupees)) return Number.NaN;
  const frac2 = (fracPart + '00').slice(0, 2);
  const paise = Number(frac2);
  const total = rupees * 100 + paise;
  return negative ? -total : total;
}