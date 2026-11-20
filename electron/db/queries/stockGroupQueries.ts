import type { SqliteDatabase } from '../types';
import { 
  detectStockGroupCycle, 
  buildStockGroupTree, 
  StockTreeResult,
  StockGroupInput,
  StockItemInput
} from '../../engine/stockGroupTree';
import { getAllStockItemsQuery } from './stockQueries';

export interface StockGroupRecord {
  id: string;
  name: string;
  parent_group_id: string | null;
  parent_group_name?: string | null;
  created_at?: string;
}

export function getAllStockGroupsQuery(db: SqliteDatabase): StockGroupRecord[] {
  return db.prepare(`
    SELECT 
      g.id,
      g.name,
      g.parent_group_id,
      p.name AS parent_group_name,
      g.created_at
    FROM stock_groups g
    LEFT JOIN stock_groups p ON g.parent_group_id = p.id
    ORDER BY g.name ASC
  `).all() as StockGroupRecord[];
}

export function getStockGroupByIdQuery(db: SqliteDatabase, id: string): StockGroupRecord | null {
  const row = db.prepare(`
    SELECT 
      g.id,
      g.name,
      g.parent_group_id,
      p.name AS parent_group_name,
      g.created_at
    FROM stock_groups g
    LEFT JOIN stock_groups p ON g.parent_group_id = p.id
    WHERE g.id = ?
  `).get(id) as StockGroupRecord | undefined;
  return row || null;
}

export function insertStockGroupQuery(
  db: SqliteDatabase,
  params: { id?: string; name: string; parent_group_id?: string | null }
): StockGroupRecord {
  const name = params.name ? params.name.trim() : '';
  if (!name) {
    throw new Error('Stock group name is required.');
  }

  const existing = db.prepare('SELECT id FROM stock_groups WHERE LOWER(name) = LOWER(?)').get(name) as { id: string } | undefined;
  if (existing) {
    throw new Error(`Stock group "${name}" already exists.`);
  }

  const parentGroupId = params.parent_group_id?.trim() || null;
  if (parentGroupId) {
    const parent = db.prepare('SELECT id, name FROM stock_groups WHERE id = ?').get(parentGroupId);
    if (!parent) {
      throw new Error(`Parent stock group "${parentGroupId}" does not exist.`);
    }
  }

  const id = params.id?.trim() || `sg_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;

  db.prepare(`
    INSERT INTO stock_groups (id, name, parent_group_id, created_at)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
  `).run(id, name, parentGroupId);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'create', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    id,
    JSON.stringify({ entity: 'stock_group', id, name, parent_group_id: parentGroupId })
  );

  return getStockGroupByIdQuery(db, id)!;
}

export function updateStockGroupQuery(
  db: SqliteDatabase,
  params: { id: string; name: string; parent_group_id?: string | null }
): StockGroupRecord {
  const existing = getStockGroupByIdQuery(db, params.id);
  if (!existing) {
    throw new Error(`Stock group "${params.id}" not found.`);
  }

  const name = params.name ? params.name.trim() : '';
  if (!name) {
    throw new Error('Stock group name cannot be empty.');
  }

  if (name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = db.prepare('SELECT id FROM stock_groups WHERE LOWER(name) = LOWER(?) AND id != ?').get(name, params.id);
    if (duplicate) {
      throw new Error(`Stock group name "${name}" is already used by another group.`);
    }
  }

  const newParentId = params.parent_group_id !== undefined ? (params.parent_group_id?.trim() || null) : existing.parent_group_id;

  if (newParentId) {
    if (newParentId === existing.id) {
      throw new Error('A stock group cannot be its own parent.');
    }

    const allGroups = getAllStockGroupsQuery(db);
    const hasCycle = detectStockGroupCycle(
      allGroups.map((g) => ({ id: g.id, name: g.name, parent_group_id: g.parent_group_id })),
      existing.id,
      newParentId
    );

    if (hasCycle) {
      throw new Error('Circular hierarchy detected: a stock group cannot be placed under its own sub-group.');
    }
  }

  db.prepare(`
    UPDATE stock_groups
    SET name = ?, parent_group_id = ?
    WHERE id = ?
  `).run(name, newParentId, existing.id);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'update', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    existing.id,
    JSON.stringify({ entity: 'stock_group', before: existing, after: { name, parent_group_id: newParentId } })
  );

  return getStockGroupByIdQuery(db, existing.id)!;
}

export function deleteStockGroupQuery(
  db: SqliteDatabase,
  id: string
): { success: boolean; message?: string } {
  const existing = getStockGroupByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Stock group "${id}" not found.`);
  }

  // 1. Check if child sub-groups exist
  const childRow = db.prepare('SELECT COUNT(*) as count FROM stock_groups WHERE parent_group_id = ?').get(id) as { count: number };
  if (childRow && childRow.count > 0) {
    throw new Error(`Cannot delete stock group "${existing.name}": it has ${childRow.count} sub-group(s). Move or delete sub-groups first.`);
  }

  // 2. Check if stock items exist in this group
  const itemRow = db.prepare('SELECT COUNT(*) as count FROM stock_items WHERE stock_group_id = ? AND is_active = 1').get(id) as { count: number };
  if (itemRow && itemRow.count > 0) {
    throw new Error(`Cannot delete stock group "${existing.name}": ${itemRow.count} stock item(s) sit under this group. Move or delete them first.`);
  }

  db.prepare('DELETE FROM stock_groups WHERE id = ?').run(id);

  // Audit log
  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
    VALUES (?, 'stock_item', ?, 'cancel', ?, 'user', CURRENT_TIMESTAMP)
  `).run(
    'aud_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
    id,
    JSON.stringify({ entity: 'stock_group', deleted: existing.name })
  );

  return { success: true };
}

export function getStockGroupTreeQuery(db: SqliteDatabase): StockTreeResult {
  const groups = getAllStockGroupsQuery(db);
  const items = getAllStockItemsQuery(db);

  const groupInputs: StockGroupInput[] = groups.map((g) => ({
    id: g.id,
    name: g.name,
    parent_group_id: g.parent_group_id,
    created_at: g.created_at
  }));

  const itemInputs: StockItemInput[] = items.map((i) => ({
    id: i.id,
    name: i.name,
    alias: i.alias,
    stock_group_id: i.stock_group_id,
    unit_symbol: i.unit_symbol || 'Pcs',
    hsn_code: i.hsn_code,
    current_qty_milli: i.opening_qty_milli, // or calculated current
    currentQtyMilli: i.opening_qty_milli,
    currentQty: i.opening_qty_milli / 1000,
    standard_selling_rate_paise: i.standard_selling_rate_paise
  }));

  return buildStockGroupTree(groupInputs, itemInputs);
}
