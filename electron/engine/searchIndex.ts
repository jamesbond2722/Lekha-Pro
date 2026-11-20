/**
 * LekhaPro: Global FTS5 Full-Text Search Engine
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../db/types';

export interface SearchResultItem {
  kind: 'ledger' | 'stock_item' | 'voucher';
  ref_id: string;
  title: string;
  subtitle: string;
}

export function indexEntity(
  db: SqliteDatabase,
  kind: 'ledger' | 'stock_item' | 'voucher',
  refId: string,
  title: string,
  subtitle: string,
  searchText: string
): void {
  // Remove existing
  db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(refId);

  // Insert fresh index entry
  db.prepare(`
    INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
    VALUES (?, ?, ?, ?, ?)
  `).run(kind, refId, title, subtitle, searchText);
}

export function removeEntityFromIndex(db: SqliteDatabase, refId: string): void {
  db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(refId);
}

export function searchGlobalIndex(
  db: SqliteDatabase,
  query: string,
  kind?: string,
  limit: number = 20
): SearchResultItem[] {
  const clean = query.trim().replace(/['"*]/g, '');
  if (!clean) return [];

  const ftsQuery = clean.split(/\s+/).map((w) => `"${w}"*`).join(' ');

  try {
    if (kind) {
      return db
        .prepare(`
          SELECT kind, ref_id, title, subtitle 
          FROM search_index 
          WHERE kind = ? AND search_index MATCH ? 
          LIMIT ?
        `)
        .all(kind, ftsQuery, limit) as SearchResultItem[];
    }

    return db
      .prepare(`
        SELECT kind, ref_id, title, subtitle 
        FROM search_index 
        WHERE search_index MATCH ? 
        LIMIT ?
      `)
      .all(ftsQuery, limit) as SearchResultItem[];
  } catch {
    // Fallback if FTS5 syntax fails
    const pattern = `%${clean}%`;
    if (kind) {
      return db
        .prepare(`
          SELECT kind, ref_id, title, subtitle 
          FROM search_index 
          WHERE kind = ? AND search_text LIKE ? 
          LIMIT ?
        `)
        .all(kind, pattern, limit) as SearchResultItem[];
    }
    return db
      .prepare(`
        SELECT kind, ref_id, title, subtitle 
        FROM search_index 
        WHERE search_text LIKE ? 
        LIMIT ?
      `)
      .all(pattern, limit) as SearchResultItem[];
  }
}
