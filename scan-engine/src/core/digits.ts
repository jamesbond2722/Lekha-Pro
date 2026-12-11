// src/core/digits.ts
// Integer-only helpers shared by money.ts and qty.ts. No floating point anywhere.

export function isDigits(s: string): boolean {
  if (s.length === 0) return false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

export function countChar(s: string, ch: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) if (s[i] === ch) n++;
  return n;
}

/** A string of digits to a safe integer, or null when it is empty, not digits, or too big. */
export function digitsToSafeInt(s: string): number | null {
  if (!isDigits(s)) return null;
  let i = 0;
  while (i < s.length - 1 && s[i] === '0') i++;
  const t = s.slice(i);
  if (t.length > 16) return null;
  const big = BigInt(t);
  if (big > BigInt(Number.MAX_SAFE_INTEGER)) return null;
  return Number(big);
}

export type Grouping = 'indian' | 'western' | 'single';

/**
 * Checks thousands groups, e.g. ['1','23','456'] (Indian) or ['123','456'] (Western).
 * Returns null when the groups follow neither style.
 */
export function classifyGroups(groups: string[]): Grouping | null {
  if (groups.length === 0) return null;
  for (const g of groups) if (!isDigits(g)) return null;
  if (groups.length === 1) return 'single';
  const first = groups[0];
  const last = groups[groups.length - 1];
  if (last.length !== 3) return null;
  const middle = groups.slice(1, -1);
  if (middle.every((g) => g.length === 3) && first.length >= 1 && first.length <= 3) return 'western';
  if (middle.every((g) => g.length === 2) && first.length >= 1 && first.length <= 2) return 'indian';
  return null;
}
