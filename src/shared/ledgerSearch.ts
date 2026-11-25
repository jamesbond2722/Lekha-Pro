/**
 * Searching and ordering for the one shared ledger picker (Design D6.1).
 *
 * The accountant types anything they remember: the ledger name, the short code
 * in its Alias, a GSTIN or a phone number. Every word typed must be found
 * somewhere on the ledger, so "shah 27" finds Shah Traders of Maharashtra.
 *
 * Recent-first order is kept in memory for the running session only. Nothing is
 * written to the browser or to a file, so a new day starts in chart order.
 */

export interface SearchableLedgerLike {
  id: string;
  name: string;
  alias?: string | null;
  gstin?: string | null;
  phone?: string | null;
  groupName?: string | null;
}

export const RECENT_LEDGER_LIMIT = 8;

/** Everything the picker may match, lower-cased and with punctuation as spaces. */
export function ledgerSearchText(ledger: SearchableLedgerLike): string {
  return [ledger.name, ledger.alias, ledger.gstin, ledger.phone, ledger.groupName]
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Every word typed must appear on the ledger. An empty query matches all. */
export function ledgerMatches(ledger: SearchableLedgerLike, query: string): boolean {
  const words = query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return true;
  const haystack = ledgerSearchText(ledger);
  return words.every((word) => haystack.includes(word));
}

export function searchLedgers<T extends SearchableLedgerLike>(ledgers: T[], query: string): T[] {
  if (!query.trim()) return ledgers;
  return ledgers.filter((ledger) => ledgerMatches(ledger, query));
}

/** Recently used ledgers first, then the rest in their original order. */
export function orderByRecent<T extends SearchableLedgerLike>(
  ledgers: T[],
  recentIds: string[]
): T[] {
  if (recentIds.length === 0) return ledgers;
  const rank = new Map(recentIds.map((id, index) => [id, index]));
  return [...ledgers].sort((a, b) => {
    const aRank = rank.has(a.id) ? (rank.get(a.id) as number) : Number.MAX_SAFE_INTEGER;
    const bRank = rank.has(b.id) ? (rank.get(b.id) as number) : Number.MAX_SAFE_INTEGER;
    return aRank - bRank;
  });
}

/** Puts the id at the front, without duplicates, and keeps the list short. */
export function rememberRecent(recentIds: string[], id: string): string[] {
  if (!id) return recentIds;
  return [id, ...recentIds.filter((existing) => existing !== id)].slice(0, RECENT_LEDGER_LIMIT);
}
