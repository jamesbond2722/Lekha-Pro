import type React from 'react';
import { formatPaise } from '../../../utils/formatters';

/**
 * Parses a rupee string into an exact integer number of paise using string math
 * (never floating-point multiplication). Rejects e/E/+ and stray characters.
 */
export function parseMoneyToPaise(raw: string, allowNegative = false): number {
  const trimmed = String(raw ?? '').replace(/₹|,/g, '').trim();
  if (!trimmed) return 0;
  const negative = allowNegative && trimmed.startsWith('-');
  const unsigned = trimmed.replace(/^[+-]/, '');
  const parts = unsigned.split('.');
  const intPart = (parts[0] || '').replace(/\D/g, '');
  const fracRaw = (parts[1] || '').replace(/\D/g, '');
  if (!intPart && !fracRaw) return 0;

  const rupees = intPart ? Number.parseInt(intPart, 10) : 0;
  let paise = Number.parseInt(fracRaw.slice(0, 2).padEnd(2, '0'), 10);
  if (fracRaw.length > 2 && Number.parseInt(fracRaw[2], 10) >= 5) {
    paise += 1;
  }
  const total = rupees * 100 + paise;
  if (!Number.isSafeInteger(total)) return 0;
  return negative ? -total : total;
}

export function formatPaiseForDisplay(paise: number, blankWhenZero = false): string {
  if (!Number.isFinite(paise) || paise === 0) return blankWhenZero ? '' : '0.00';
  return formatPaise(Math.round(paise), false);
}

export function formatPaiseForEdit(paise: number, blankWhenZero = false): string {
  if (!Number.isFinite(paise) || paise === 0) return blankWhenZero ? '' : '0';
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(Math.round(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${sign}${rupees}`;
  return `${sign}${rupees}.${String(rem).padStart(2, '0').replace(/0$/, '')}`;
}

/** Parses a quantity string into exact integer thousandths (qty_milli). 2.5 -> 2500. */
export function parseQtyToMilli(raw: string): number {
  const trimmed = String(raw ?? '').replace(/,/g, '').trim();
  if (!trimmed) return 0;
  const parts = trimmed.split('.');
  const intPart = (parts[0] || '').replace(/\D/g, '');
  const fracRaw = (parts[1] || '').replace(/\D/g, '');
  if (!intPart && !fracRaw) return 0;

  const whole = intPart ? Number.parseInt(intPart, 10) : 0;
  let milli = Number.parseInt(fracRaw.slice(0, 3).padEnd(3, '0'), 10);
  if (fracRaw.length > 3 && Number.parseInt(fracRaw[3], 10) >= 5) {
    milli += 1;
  }
  const total = whole * 1000 + milli;
  return Number.isSafeInteger(total) ? total : 0;
}

export function formatQtyMilliForInput(qtyMilli: number, blankWhenZero = false): string {
  if (!Number.isFinite(qtyMilli) || qtyMilli === 0) return blankWhenZero ? '' : '0';
  const abs = Math.abs(Math.round(qtyMilli));
  const whole = Math.floor(abs / 1000);
  const rem = abs % 1000;
  if (rem === 0) return String(whole);
  return `${whole}.${String(rem).padStart(3, '0').replace(/0+$/, '')}`;
}

/** Parses a percentage string into integer basis points (18.5% -> 1850). */
export function parsePercentToBps(raw: string, maxBps = 10000): number {
  const bps = parseMoneyToPaise(raw, false);
  return Math.max(0, Math.min(maxBps, bps));
}

export function formatBpsForInput(bps: number, blankWhenZero = false): string {
  if (!Number.isFinite(bps) || bps === 0) return blankWhenZero ? '' : '0';
  return formatPaiseForEdit(bps, blankWhenZero);
}

export function sanitizeDecimalText(raw: string, maxDecimals: number, allowNegative = false): string {
  let out = '';
  let hasDot = false;
  let decimals = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      if (hasDot) {
        if (decimals >= maxDecimals) continue;
        decimals += 1;
      }
      out += ch;
    } else if (ch === '.' && maxDecimals > 0 && !hasDot) {
      hasDot = true;
      out += ch;
    } else if (ch === '-' && allowNegative && out.length === 0) {
      out += ch;
    }
  }
  return out;
}

/**
 * Blocks scientific notation (`e`/`E`/`+`), unwanted `-`, and ArrowUp/ArrowDown
 * value stepping so accidental key presses never corrupt accounting amounts.
 */
export function guardNumericKeyDown(
  e: React.KeyboardEvent<HTMLInputElement>,
  opts: { allowDecimal: boolean; allowNegative?: boolean }
): void {
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.key.length > 1) return;
  if (e.key >= '0' && e.key <= '9') return;
  if (opts.allowDecimal && e.key === '.' && !e.currentTarget.value.includes('.')) return;
  if (opts.allowNegative && e.key === '-' && e.currentTarget.selectionStart === 0 && !e.currentTarget.value.includes('-')) {
    return;
  }
  e.preventDefault();
}

export function guardNumericWheel(e: React.WheelEvent<HTMLInputElement>): void {
  if (document.activeElement === e.currentTarget) {
    e.currentTarget.blur();
  }
}
