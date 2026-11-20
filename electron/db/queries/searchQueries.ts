/**
 * LekhaPro: Global Search Queries
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  searchGlobalIndex,
  indexEntity,
  removeEntityFromIndex,
  type SearchResultItem
} from '../../engine/searchIndex';

export function searchGlobalQuery(
  db: SqliteDatabase,
  params: { query: string; kind?: string; limit?: number }
): SearchResultItem[] {
  return searchGlobalIndex(db, params.query, params.kind, params.limit);
}

export function indexEntityQuery(
  db: SqliteDatabase,
  params: {
    kind: 'ledger' | 'stock_item' | 'voucher';
    refId: string;
    title: string;
    subtitle: string;
    searchText: string;
  }
): void {
  indexEntity(db, params.kind, params.refId, params.title, params.subtitle, params.searchText);
}

export function removeEntityFromIndexQuery(db: SqliteDatabase, refId: string): void {
  removeEntityFromIndex(db, refId);
}
