/**
 * LekhaPro: Frontend Search Service
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';

export interface SearchResultItem {
  kind: 'ledger' | 'stock_item' | 'voucher';
  ref_id: string;
  title: string;
  subtitle: string;
}

export async function searchGlobal(query: string, kind?: string, limit: number = 20): Promise<SearchResultItem[]> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('search:global', { query, kind, limit });
      return res || [];
    } catch (err) {
      console.error('Failed to run global search:', err);
    }
  }
  return [];
}
