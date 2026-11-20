/**
 * LekhaPro: Frontend Search Service
 * Rule: Strictly < 300 lines.
 */

export interface SearchResultItem {
  kind: 'ledger' | 'stock_item' | 'voucher';
  ref_id: string;
  title: string;
  subtitle: string;
}

export async function searchGlobal(query: string, kind?: string, limit: number = 20): Promise<SearchResultItem[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('search:global', { query, kind, limit });
      return res || [];
    } catch (err) {
      console.error('Failed to run global search:', err);
    }
  }
  return [];
}
