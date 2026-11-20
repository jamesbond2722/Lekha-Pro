import type { SqliteDatabase } from '../types';

export interface GodownRecord {
  id: string;
  name: string;
  location?: string | null;
  is_default: number;
  created_at?: string;
}

export interface ItemGodownOpeningRecord {
  id: string;
  item_id: string;
  godown_id: string;
  godown_name?: string;
  opening_qty_milli: number;
  opening_rate_paise: number;
  opening_value_paise: number;
  created_at?: string;
}

export function getAllGodownsQuery(db: SqliteDatabase): GodownRecord[] {
  return db.prepare('SELECT * FROM godowns ORDER BY is_default DESC, name ASC').all() as GodownRecord[];
}

export function getGodownByIdQuery(db: SqliteDatabase, id: string): GodownRecord | null {
  const row = db.prepare('SELECT * FROM godowns WHERE id = ?').get(id) as GodownRecord | undefined;
  return row || null;
}

export function insertGodownQuery(
  db: SqliteDatabase,
  params: { id?: string; name: string; location?: string | null; is_default?: number }
): GodownRecord {
  const name = params.name.trim();
  if (!name) {
    throw new Error('Godown / Location name is required.');
  }

  const existing = db.prepare('SELECT id FROM godowns WHERE LOWER(name) = LOWER(?)').get(name);
  if (existing) {
    throw new Error(`Godown "${name}" already exists.`);
  }

  const id = params.id?.trim() || `gdn_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
  const isDefault = params.is_default ? 1 : 0;

  db.prepare(`
    INSERT INTO godowns (id, name, location, is_default, created_at)
    VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
  `).run(id, name, params.location?.trim() || null, isDefault);

  return getGodownByIdQuery(db, id)!;
}

export function updateGodownQuery(
  db: SqliteDatabase,
  params: { id: string; name: string; location?: string | null }
): GodownRecord {
  const existing = getGodownByIdQuery(db, params.id);
  if (!existing) {
    throw new Error(`Godown "${params.id}" not found.`);
  }

  const name = params.name.trim();
  if (!name) {
    throw new Error('Godown name cannot be empty.');
  }

  if (name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = db.prepare('SELECT id FROM godowns WHERE LOWER(name) = LOWER(?) AND id != ?').get(name, params.id);
    if (duplicate) {
      throw new Error(`Godown name "${name}" is already in use.`);
    }
  }

  db.prepare(`
    UPDATE godowns SET
      name = ?,
      location = ?
    WHERE id = ?
  `).run(name, params.location !== undefined ? (params.location?.trim() || null) : existing.location, existing.id);

  return getGodownByIdQuery(db, existing.id)!;
}

export function deleteGodownQuery(db: SqliteDatabase, id: string): { success: boolean } {
  const existing = getGodownByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Godown "${id}" not found.`);
  }

  if (existing.is_default === 1) {
    throw new Error('Cannot delete default Main Location godown.');
  }

  // 1. Check stock movements
  const movCount = (db.prepare('SELECT COUNT(*) as count FROM stock_movements WHERE godown_id = ?').get(id) as { count: number }).count;
  if (movCount > 0) {
    throw new Error(`Cannot delete godown "${existing.name}": it has ${movCount} stock movement transaction(s).`);
  }

  // 2. Check opening stock
  const openCount = (db.prepare('SELECT COUNT(*) as count FROM item_godown_opening_balances WHERE godown_id = ? AND opening_qty_milli > 0').get(id) as { count: number }).count;
  if (openCount > 0) {
    throw new Error(`Cannot delete godown "${existing.name}": ${openCount} stock item(s) have opening balance in it.`);
  }

  db.prepare('DELETE FROM item_godown_opening_balances WHERE godown_id = ?').run(id);
  db.prepare('DELETE FROM godowns WHERE id = ?').run(id);

  return { success: true };
}

export function getItemGodownOpeningBalancesQuery(
  db: SqliteDatabase,
  itemId: string
): ItemGodownOpeningRecord[] {
  return db.prepare(`
    SELECT 
      b.*,
      g.name AS godown_name
    FROM item_godown_opening_balances b
    INNER JOIN godowns g ON b.godown_id = g.id
    WHERE b.item_id = ?
    ORDER BY g.name ASC
  `).all(itemId) as ItemGodownOpeningRecord[];
}

export function saveItemGodownOpeningBalancesQuery(
  db: SqliteDatabase,
  itemId: string,
  balances: Array<{
    godown_id: string;
    opening_qty_milli: number;
    opening_rate_paise: number;
    opening_value_paise?: number;
  }>
): { totalQtyMilli: number; totalValuePaise: number } {
  // Clear previous opening allocations for this item
  db.prepare('DELETE FROM item_godown_opening_balances WHERE item_id = ?').run(itemId);

  let totalQtyMilli = 0;
  let totalValuePaise = 0;

  const insertStmt = db.prepare(`
    INSERT INTO item_godown_opening_balances (
      id, item_id, godown_id, opening_qty_milli, opening_rate_paise, opening_value_paise, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
  `);

  for (const b of balances) {
    const qtyMilli = Math.round(b.opening_qty_milli || 0);
    const ratePaise = Math.round(b.opening_rate_paise || 0);
    const valuePaise = b.opening_value_paise !== undefined 
      ? Math.round(b.opening_value_paise) 
      : Math.round((qtyMilli * ratePaise) / 1000);

    if (qtyMilli > 0) {
      const id = `opn_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
      insertStmt.run(id, itemId, b.godown_id, qtyMilli, ratePaise, valuePaise);
      totalQtyMilli += qtyMilli;
      totalValuePaise += valuePaise;
    }
  }

  // Update item totals in stock_items
  const avgRatePaise = totalQtyMilli > 0 ? Math.round((totalValuePaise * 1000) / totalQtyMilli) : 0;
  db.prepare(`
    UPDATE stock_items SET
      opening_qty_milli = ?,
      opening_value_paise = ?,
      opening_rate_paise = ?
    WHERE id = ?
  `).run(totalQtyMilli, totalValuePaise, avgRatePaise, itemId);

  return { totalQtyMilli, totalValuePaise };
}
