const NON_WORD_RE = /[^\p{L}\p{N}\p{M}]+/gu;

export function normalizeSearchText(raw: string): string {
  return raw.toLowerCase().replace(NON_WORD_RE, ' ').replace(/\s+/g, ' ').trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

/**
 * Scores how well an item matches every query token across primary and secondary text.
 * Returns -1 when any token is missing, otherwise 0 (exact) .. 4 (secondary match).
 */
export function scoreSearchMatch(
  query: string,
  primary: string,
  secondaryFields: Array<string | null | undefined> = []
): number {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return 0;

  const rawQ = query.trim().toLowerCase();
  const normQ = normalizeSearchText(query);
  const rawPrimary = primary.toLowerCase();
  const normPrimary = normalizeSearchText(primary);

  const combinedRaw = [primary, ...secondaryFields.filter(Boolean)].join(' ').toLowerCase();
  const combinedNorm = normalizeSearchText(combinedRaw);

  const matchesAll = tokens.every((tok) => combinedRaw.includes(tok) || combinedNorm.includes(tok));
  if (!matchesAll) return -1;

  if (rawPrimary === rawQ || normPrimary === normQ) return 0;
  if (rawPrimary.startsWith(rawQ) || normPrimary.startsWith(normQ)) return 1;

  const primaryWords = normPrimary.split(' ').filter(Boolean);
  if (tokens.every((tok) => primaryWords.some((w) => w.startsWith(tok)))) return 2;
  if (tokens.every((tok) => rawPrimary.includes(tok) || normPrimary.includes(tok))) return 3;
  return 4;
}

export function filterAndRankByQuery<T>(
  items: T[],
  query: string,
  getPrimary: (item: T) => string,
  getSecondary?: (item: T) => Array<string | null | undefined>
): T[] {
  if (!query.trim()) return items;
  const scored: Array<{ item: T; score: number; index: number }> = [];
  items.forEach((item, index) => {
    const score = scoreSearchMatch(query, getPrimary(item), getSecondary ? getSecondary(item) : []);
    if (score >= 0) scored.push({ item, score, index });
  });
  scored.sort((a, b) => (a.score !== b.score ? a.score - b.score : a.index - b.index));
  return scored.map((entry) => entry.item);
}
