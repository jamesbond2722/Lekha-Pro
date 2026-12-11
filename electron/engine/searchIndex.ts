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

/** Zero-float rupee amount string parser -> integer paise (returns null if not numeric). */
function parsePositiveAmountToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [rupeesStr, decStr = ''] = cleaned.split('.');
  const rupees = parseInt(rupeesStr, 10) || 0;
  const paise = parseInt((decStr + '00').slice(0, 2), 10) || 0;
  const total = rupees * 100 + paise;
  return total > 0 ? total : null;
}

function fmtPaiseBadge(p: number): string {
  const abs = Math.round(Math.abs(p || 0));
  const r = Math.floor(abs / 100);
  const c = abs % 100;
  return `₹${r.toLocaleString('en-IN')}.${String(c).padStart(2, '0')}`;
}

export function indexEntity(
  db: SqliteDatabase,
  kind: 'ledger' | 'stock_item' | 'voucher',
  refId: string,
  title: string,
  subtitle: string,
  searchText: string
): void {
  db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(refId);
  db.prepare(`
    INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
    VALUES (?, ?, ?, ?, ?)
  `).run(kind, refId, title, subtitle, searchText);
}

export function removeEntityFromIndex(db: SqliteDatabase, refId: string): void {
  db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(refId);
}

function searchLiveVouchers(
  db: SqliteDatabase,
  cleanQuery: string,
  limit: number
): SearchResultItem[] {
  const pattern = `%${cleanQuery}%`;
  const amountPaise = parsePositiveAmountToPaise(cleanQuery);
  try {
    const rows = db
      .prepare(`
        SELECT v.id, v.voucher_type, v.voucher_number, v.date, v.total_paise, v.narration, l.name AS party_name
        FROM vouchers v
        LEFT JOIN ledgers l ON l.id = v.party_ledger_id
        WHERE COALESCE(v.is_cancelled, 0) = 0
          AND (
            v.voucher_number LIKE ?
            OR COALESCE(v.narration, '') LIKE ?
            OR COALESCE(l.name, '') LIKE ?
            ${amountPaise !== null ? 'OR v.total_paise = ?' : ''}
          )
        ORDER BY v.date DESC, v.voucher_number DESC
        LIMIT ?
      `)
      .all(...(amountPaise !== null ? [pattern, pattern, pattern, amountPaise, limit] : [pattern, pattern, pattern, limit])) as Array<{
        id: string;
        voucher_type: string;
        voucher_number: string;
        date: string;
        total_paise: number;
        narration?: string | null;
        party_name?: string | null;
      }>;

    return rows.map((v) => ({
      kind: 'voucher' as const,
      ref_id: v.id,
      title: `${v.voucher_type} #${v.voucher_number}${v.party_name ? ` · ${v.party_name}` : ''}`,
      subtitle: `${v.date} · ${fmtPaiseBadge(v.total_paise)}${v.narration ? ` · ${v.narration}` : ''}`
    }));
  } catch {
    return [];
  }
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
  let ftsRows: SearchResultItem[] = [];

  try {
    ftsRows = (kind
      ? db
          .prepare(`
            SELECT kind, ref_id, title, subtitle
            FROM search_index
            WHERE kind = ? AND search_index MATCH ?
            LIMIT ?
          `)
          .all(kind, ftsQuery, limit)
      : db
          .prepare(`
            SELECT kind, ref_id, title, subtitle
            FROM search_index
            WHERE search_index MATCH ?
            LIMIT ?
          `)
          .all(ftsQuery, limit)) as SearchResultItem[];
  } catch {
    const pattern = `%${clean}%`;
    ftsRows = (kind
      ? db
          .prepare(`
            SELECT kind, ref_id, title, subtitle
            FROM search_index
            WHERE kind = ? AND search_text LIKE ?
            LIMIT ?
          `)
          .all(kind, pattern, limit)
      : db
          .prepare(`
            SELECT kind, ref_id, title, subtitle
            FROM search_index
            WHERE search_text LIKE ?
            LIMIT ?
          `)
          .all(pattern, limit)) as SearchResultItem[];
  }

  if (kind && kind !== 'voucher') return ftsRows;

  const voucherRows = searchLiveVouchers(db, clean, limit);
  const seen = new Set<string>();
  const combined: SearchResultItem[] = [];
  for (const row of [...voucherRows, ...ftsRows]) {
    const key = `${row.kind}:${row.ref_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(row);
    if (combined.length >= limit) break;
  }
  return combined;
}
