// Small pure helpers for the typed-command screen (no React, no database).
import type { LedgerRef } from '../../../scan-engine/src/core/types';
import { formatPaise, parsePaiseFromRupeeString } from '../../shared/money';

/** "2026-12-10" -> "10-12-2026". Anything that is not an ISO date is returned unchanged. */
export function isoToDisplayDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(iso ?? '');
}

/** Dr when the balance is zero or positive, Cr when negative (same rule as answerVoiceQuery). */
export function balanceSide(paise: number): 'Dr' | 'Cr' | '' {
  if (!Number.isFinite(paise) || Math.trunc(paise) === 0) return '';
  return paise > 0 ? 'Dr' : 'Cr';
}

export interface AnswerParts {
  title: string; // "Cash balance as on 10-12-2026"
  amountText: string; // rupee sign + "1,23,456.00 Dr"
  fullText: string; // "Cash balance as on 10-12-2026: <rupee sign>1,23,456.00 Dr"
}

/** Builds the sentence shown in the answer card. `withSide` is false for sales / purchase totals. */
export function buildAnswerParts(label: string, asOfIso: string, amountPaise: number, withSide: boolean): AnswerParts {
  const title = `${label} ${withSide ? 'as on' : 'up to'} ${isoToDisplayDate(asOfIso)}`;
  const side = withSide ? balanceSide(amountPaise) : '';
  const amountText = `${formatPaise(Math.abs(Math.trunc(amountPaise || 0)))}${side ? ' ' + side : ''}`;
  return { title, amountText, fullText: `${title}: ${amountText}` };
}

/** Typed re-confirmation amount -> integer paise. Empty, invalid or zero -> null. */
export function parseTypedAmountPaise(text: string): number | null {
  const paise = parsePaiseFromRupeeString(text);
  if (!Number.isFinite(paise) || paise <= 0) return null;
  return paise;
}

function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length];
}

/** Up to `max` ledger names that look like what the person typed (for "Did you mean ..."). */
export function suggestLedgerNames(typed: string, refs: LedgerRef[], max = 3): string[] {
  const q = typed.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter((t) => t.length >= 3);
  const scored: Array<{ name: string; score: number }> = [];
  for (const ref of refs) {
    const name = String(ref.name || '');
    const lower = name.toLowerCase();
    if (!lower) continue;
    const words = lower.split(/[\s.,&()/-]+/).filter(Boolean);
    let score = Number.POSITIVE_INFINITY;
    if (lower.includes(q) || q.includes(lower)) score = 0;
    else if (tokens.some((t) => lower.includes(t))) score = 1;
    else {
      const best = Math.min(levenshtein(q, lower), ...words.map((w) => levenshtein(q, w)));
      if (best <= Math.max(2, Math.floor(q.length / 3))) score = 2 + best;
    }
    if (Number.isFinite(score)) scored.push({ name, score });
  }
  scored.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  return scored.slice(0, max).map((s) => s.name);
}

export function partyNotFoundMessage(typed: string, suggestions: string[]): string {
  const base = `I could not find a ledger called '${typed}'.`;
  return suggestions.length
    ? `${base} Did you mean: ${suggestions.join(', ')}?`
    : `${base} Please check the name in your ledger list.`;
}

export function partyAmbiguousMessage(typed: string, suggestions: string[]): string {
  return suggestions.length
    ? `More than one ledger looks like '${typed}': ${suggestions.join(', ')}. Please type the full ledger name.`
    : `More than one ledger looks like '${typed}'. Please type the full ledger name.`;
}

/** Plain-language text for any thrown value. Never returns an empty string. */
export function friendlyError(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  const msg = raw.trim();
  return msg ? `Something went wrong: ${msg}` : 'Something went wrong. Please try again.';
}
