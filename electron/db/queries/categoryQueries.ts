import type { SqliteDatabase } from '../types';

export interface StockCategoryRecord {
  id: string;
  name: string;
  created_at?: string;
}

export function getAllStockCategoriesQuery(db: SqliteDatabase): StockCategoryRecord[] {
  return db.prepare('SELECT * FROM stock_categories ORDER BY name ASC').all() as StockCategoryRecord[];
}

export function getStockCategoryByIdQuery(db: SqliteDatabase, id: string): StockCategoryRecord | null {
  const row = db.prepare('SELECT * FROM stock_categories WHERE id = ?').get(id) as StockCategoryRecord | undefined;
  return row || null;
}

export function insertStockCategoryQuery(
  db: SqliteDatabase,
  params: { id?: string; name: string }
): StockCategoryRecord {
  const name = params.name ? params.name.trim() : '';
  if (!name) {
    throw new Error('Stock category name is required.');
  }

  const existing = db.prepare('SELECT id FROM stock_categories WHERE LOWER(name) = LOWER(?)').get(name);
  if (existing) {
    throw new Error(`Stock category "${name}" already exists.`);
  }

  const id = params.id?.trim() || `cat_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;

  db.prepare('INSERT INTO stock_categories (id, name, created_at) VALUES (?, ?, CURRENT_TIMESTAMP)').run(id, name);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'create', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    id,
    JSON.stringify({ entity: 'stock_category', id, name })
  );

  return getStockCategoryByIdQuery(db, id)!;
}

export function updateStockCategoryQuery(
  db: SqliteDatabase,
  params: { id: string; name: string }
): StockCategoryRecord {
  const existing = getStockCategoryByIdQuery(db, params.id);
  if (!existing) {
    throw new Error(`Stock category "${params.id}" not found.`);
  }

  const name = params.name ? params.name.trim() : '';
  if (!name) {
    throw new Error('Stock category name cannot be empty.');
  }

  if (name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = db.prepare('SELECT id FROM stock_categories WHERE LOWER(name) = LOWER(?) AND id != ?').get(name, params.id);
    if (duplicate) {
      throw new Error(`Stock category name "${name}" is already in use.`);
    }
  }

  db.prepare('UPDATE stock_categories SET name = ? WHERE id = ?').run(name, existing.id);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'update', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    existing.id,
    JSON.stringify({ entity: 'stock_category', before: existing.name, after: name })
  );

  return getStockCategoryByIdQuery(db, existing.id)!;
}

export function deleteStockCategoryQuery(
  db: SqliteDatabase,
  id: string
): { success: boolean } {
  const existing = getStockCategoryByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Stock category "${id}" not found.`);
  }

  const itemCount = (db.prepare('SELECT COUNT(*) as count FROM stock_items WHERE stock_category_id = ?').get(id) as { count: number }).count;
  if (itemCount > 0) {
    throw new Error(`Cannot delete category "${existing.name}": it is assigned to ${itemCount} stock item(s).`);
  }

  db.prepare('DELETE FROM stock_categories WHERE id = ?').run(id);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'cancel', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    id,
    JSON.stringify({ entity: 'stock_category', deleted: existing.name })
  );

  return { success: true };
}
