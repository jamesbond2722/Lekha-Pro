import crypto from 'crypto';
import type { SqliteDatabase } from '../types';
import { withAudit } from '../../engine/audit/withAudit';

export interface StockItemRecord {
  id: string;
  name: string;
  local_name?: string | null;
  alias?: string | null;
  stock_group_id?: string | null;
  stock_group_name?: string | null;
  stock_category_id?: string | null;
  unit_id: string;
  unit_symbol?: string | null;
  unit_name?: string | null;
  hsn_code: string;
  gst_rate_percent: number;
  gst_rate_bp?: number;
  opening_qty_milli: number;
  opening_rate_paise: number;
  opening_value_paise: number;
  min_stock_level_milli: number;
  standard_selling_rate_paise: number;
  standard_purchase_rate_paise: number;
  mrp_paise?: number;
  reorder_level_milli?: number;
  reorder_qty_milli?: number;
  min_order_qty_milli?: number;
  valuation_method?: string | null;
  alternate_unit_id?: string | null;
  alternate_unit_symbol?: string | null;
  alternate_unit_conversion_factor?: number | null;
  track_batches?: number;
  track_serials?: number;
  track_expiry?: number;
  default_godown_id?: string | null;
  barcode?: string | null;
  is_active: number;
  created_at?: string;
  updated_at?: string;
}

const SELECT_STOCK_FIELDS = `
  si.*,
  sg.name AS stock_group_name,
  u.symbol AS unit_symbol,
  u.name AS unit_name,
  au.symbol AS alternate_unit_symbol,
  (SELECT ib.code FROM item_barcodes ib WHERE ib.item_id = si.id ORDER BY ib.created_at ASC LIMIT 1) AS barcode
`;

export function getAllStockItemsQuery(db: SqliteDatabase): StockItemRecord[] {
  return db.prepare(`
    SELECT ${SELECT_STOCK_FIELDS}
    FROM stock_items si
    LEFT JOIN stock_groups sg ON si.stock_group_id = sg.id
    LEFT JOIN units u ON si.unit_id = u.id
    LEFT JOIN units au ON si.alternate_unit_id = au.id
    WHERE si.is_active = 1
    ORDER BY si.name ASC
  `).all() as StockItemRecord[];
}

export function getStockItemByIdQuery(db: SqliteDatabase, id: string): StockItemRecord | null {
  const row = db.prepare(`
    SELECT ${SELECT_STOCK_FIELDS}
    FROM stock_items si
    LEFT JOIN stock_groups sg ON si.stock_group_id = sg.id
    LEFT JOIN units u ON si.unit_id = u.id
    LEFT JOIN units au ON si.alternate_unit_id = au.id
    WHERE si.id = ?
  `).get(id) as StockItemRecord | undefined;
  return row || null;
}

export function findStockItemByBarcodeQuery(db: SqliteDatabase, code: string): StockItemRecord | null {
  const clean = (code || '').trim();
  if (!clean) return null;
  const row = db.prepare(`
    SELECT ${SELECT_STOCK_FIELDS}
    FROM stock_items si
    JOIN item_barcodes ib ON ib.item_id = si.id
    LEFT JOIN stock_groups sg ON si.stock_group_id = sg.id
    LEFT JOIN units u ON si.unit_id = u.id
    LEFT JOIN units au ON si.alternate_unit_id = au.id
    WHERE ib.code = ? AND si.is_active = 1
    LIMIT 1
  `).get(clean) as StockItemRecord | undefined;
  return row || null;
}

function syncPrimaryBarcode(db: SqliteDatabase, itemId: string, barcode?: string | null): void {
  if (barcode === undefined) return;
  const clean = (barcode || '').trim();
  db.prepare('DELETE FROM item_barcodes WHERE item_id = ?').run(itemId);
  if (clean) {
    db.prepare('INSERT INTO item_barcodes (id, item_id, code, created_at) VALUES (?, ?, ?, ?)')
      .run(`bc_${crypto.randomUUID()}`, itemId, clean, new Date().toISOString());
  }
}

export function insertStockItemQuery(
  db: SqliteDatabase,
  item: Partial<StockItemRecord> & { id: string; name: string; unit_id: string; hsn_code: string }
): StockItemRecord {
  return withAudit({
    db,
    entityType: 'stock_item',
    entityId: item.id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      const stmt = db.prepare(`
        INSERT INTO stock_items (
          id, name, local_name, alias, stock_group_id, stock_category_id, unit_id,
          hsn_code, gst_rate_percent, gst_rate_bp, opening_qty_milli, opening_rate_paise,
          opening_value_paise, min_stock_level_milli, standard_selling_rate_paise,
          standard_purchase_rate_paise, mrp_paise, reorder_level_milli, reorder_qty_milli,
          min_order_qty_milli, valuation_method, alternate_unit_id,
          alternate_unit_conversion_factor, track_batches, track_serials, track_expiry,
          default_godown_id, is_active, created_at, updated_at
        ) VALUES (
          @id, @name, @local_name, @alias, @stock_group_id, @stock_category_id, @unit_id,
          @hsn_code, @gst_rate_percent, @gst_rate_bp, @opening_qty_milli, @opening_rate_paise,
          @opening_value_paise, @min_stock_level_milli, @standard_selling_rate_paise,
          @standard_purchase_rate_paise, @mrp_paise, @reorder_level_milli, @reorder_qty_milli,
          @min_order_qty_milli, @valuation_method, @alternate_unit_id,
          @alternate_unit_conversion_factor, @track_batches, @track_serials, @track_expiry,
          @default_godown_id, @is_active, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);

      const gstRateBp = item.gst_rate_bp !== undefined
        ? item.gst_rate_bp
        : (item.gst_rate_percent !== undefined ? item.gst_rate_percent * 100 : 1800);
      const gstRatePercent = item.gst_rate_percent !== undefined
        ? item.gst_rate_percent
        : Math.round(gstRateBp / 100);

      stmt.run({
        id: item.id,
        name: item.name.trim(),
        local_name: item.local_name?.trim() || null,
        alias: item.alias?.trim() || null,
        stock_group_id: item.stock_group_id || null,
        stock_category_id: item.stock_category_id || null,
        unit_id: item.unit_id,
        hsn_code: item.hsn_code.trim(),
        gst_rate_percent: gstRatePercent,
        gst_rate_bp: gstRateBp,
        opening_qty_milli: Math.round(item.opening_qty_milli || 0),
        opening_rate_paise: Math.round(item.opening_rate_paise || 0),
        opening_value_paise: Math.round(item.opening_value_paise || 0),
        min_stock_level_milli: Math.round(item.min_stock_level_milli || 0),
        standard_selling_rate_paise: Math.round(item.standard_selling_rate_paise || 0),
        standard_purchase_rate_paise: Math.round(item.standard_purchase_rate_paise || 0),
        mrp_paise: Math.round(item.mrp_paise || 0),
        reorder_level_milli: Math.round(item.reorder_level_milli || 0),
        reorder_qty_milli: Math.round(item.reorder_qty_milli || 0),
        min_order_qty_milli: Math.round(item.min_order_qty_milli || 0),
        valuation_method: item.valuation_method || 'DEFAULT',
        alternate_unit_id: item.alternate_unit_id || null,
        alternate_unit_conversion_factor: item.alternate_unit_conversion_factor ?? null,
        track_batches: item.track_batches ? 1 : 0,
        track_serials: item.track_serials ? 1 : 0,
        track_expiry: item.track_expiry ? 1 : 0,
        default_godown_id: item.default_godown_id || null,
        is_active: item.is_active !== undefined ? item.is_active : 1
      });

      syncPrimaryBarcode(db, item.id, item.barcode);
      return getStockItemByIdQuery(db, item.id)!;
    },
    loadAfter: (res) => res
  });
}

export function updateStockItemQuery(db: SqliteDatabase, item: Partial<StockItemRecord> & { id: string }): StockItemRecord {
  const existing = getStockItemByIdQuery(db, item.id);
  if (!existing) throw new Error(`Stock item "${item.id}" not found.`);
  const name = item.name !== undefined ? item.name.trim() : existing.name;
  if (!name) throw new Error('Stock item name cannot be empty.');

  return withAudit({
    db,
    entityType: 'stock_item',
    entityId: item.id,
    action: 'ALTER',
    loadBefore: () => existing,
    operation: () => {
      const gstRateBp = item.gst_rate_bp !== undefined
        ? item.gst_rate_bp
        : (item.gst_rate_percent !== undefined ? item.gst_rate_percent * 100 : (existing.gst_rate_bp || existing.gst_rate_percent * 100));
      const gstRatePercent = item.gst_rate_percent !== undefined ? item.gst_rate_percent : Math.round(gstRateBp / 100);

      db.prepare(`
        UPDATE stock_items SET
          name = @name, local_name = @local_name, alias = @alias,
          stock_group_id = @stock_group_id, stock_category_id = @stock_category_id,
          unit_id = @unit_id, hsn_code = @hsn_code, gst_rate_percent = @gst_rate_percent,
          gst_rate_bp = @gst_rate_bp, opening_qty_milli = @opening_qty_milli,
          opening_rate_paise = @opening_rate_paise, opening_value_paise = @opening_value_paise,
          min_stock_level_milli = @min_stock_level_milli,
          standard_selling_rate_paise = @standard_selling_rate_paise,
          standard_purchase_rate_paise = @standard_purchase_rate_paise,
          mrp_paise = @mrp_paise, reorder_level_milli = @reorder_level_milli,
          reorder_qty_milli = @reorder_qty_milli, min_order_qty_milli = @min_order_qty_milli,
          valuation_method = @valuation_method, alternate_unit_id = @alternate_unit_id,
          alternate_unit_conversion_factor = @alternate_unit_conversion_factor,
          track_batches = @track_batches, track_serials = @track_serials,
          track_expiry = @track_expiry, default_godown_id = @default_godown_id,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `).run({
        id: item.id,
        name,
        local_name: item.local_name !== undefined ? (item.local_name?.trim() || null) : existing.local_name,
        alias: item.alias !== undefined ? (item.alias?.trim() || null) : existing.alias,
        stock_group_id: item.stock_group_id !== undefined ? (item.stock_group_id || null) : existing.stock_group_id,
        stock_category_id: item.stock_category_id !== undefined ? (item.stock_category_id || null) : existing.stock_category_id,
        unit_id: item.unit_id || existing.unit_id,
        hsn_code: item.hsn_code !== undefined ? item.hsn_code.trim() : existing.hsn_code,
        gst_rate_percent: gstRatePercent,
        gst_rate_bp: gstRateBp,
        opening_qty_milli: item.opening_qty_milli !== undefined ? Math.round(item.opening_qty_milli) : existing.opening_qty_milli,
        opening_rate_paise: item.opening_rate_paise !== undefined ? Math.round(item.opening_rate_paise) : existing.opening_rate_paise,
        opening_value_paise: item.opening_value_paise !== undefined ? Math.round(item.opening_value_paise) : existing.opening_value_paise,
        min_stock_level_milli: item.min_stock_level_milli !== undefined ? Math.round(item.min_stock_level_milli) : existing.min_stock_level_milli,
        standard_selling_rate_paise: item.standard_selling_rate_paise !== undefined ? Math.round(item.standard_selling_rate_paise) : existing.standard_selling_rate_paise,
        standard_purchase_rate_paise: item.standard_purchase_rate_paise !== undefined ? Math.round(item.standard_purchase_rate_paise) : existing.standard_purchase_rate_paise,
        mrp_paise: item.mrp_paise !== undefined ? Math.round(item.mrp_paise) : (existing.mrp_paise || 0),
        reorder_level_milli: item.reorder_level_milli !== undefined ? Math.round(item.reorder_level_milli) : (existing.reorder_level_milli || 0),
        reorder_qty_milli: item.reorder_qty_milli !== undefined ? Math.round(item.reorder_qty_milli) : (existing.reorder_qty_milli || 0),
        min_order_qty_milli: item.min_order_qty_milli !== undefined ? Math.round(item.min_order_qty_milli) : (existing.min_order_qty_milli || 0),
        valuation_method: item.valuation_method !== undefined ? (item.valuation_method || 'DEFAULT') : (existing.valuation_method || 'DEFAULT'),
        alternate_unit_id: item.alternate_unit_id !== undefined ? (item.alternate_unit_id || null) : (existing.alternate_unit_id ?? null),
        alternate_unit_conversion_factor: item.alternate_unit_conversion_factor !== undefined ? item.alternate_unit_conversion_factor : (existing.alternate_unit_conversion_factor ?? null),
        track_batches: item.track_batches !== undefined ? (item.track_batches ? 1 : 0) : (existing.track_batches || 0),
        track_serials: item.track_serials !== undefined ? (item.track_serials ? 1 : 0) : (existing.track_serials || 0),
        track_expiry: item.track_expiry !== undefined ? (item.track_expiry ? 1 : 0) : (existing.track_expiry || 0),
        default_godown_id: item.default_godown_id !== undefined ? (item.default_godown_id || null) : (existing.default_godown_id ?? null)
      });

      syncPrimaryBarcode(db, item.id, item.barcode);
      return getStockItemByIdQuery(db, item.id)!;
    },
    loadAfter: (res) => res
  });
}

export function deleteStockItemQuery(db: SqliteDatabase, id: string): { success: boolean; message?: string } {
  const existing = getStockItemByIdQuery(db, id);
  if (!existing) throw new Error(`Stock item "${id}" not found.`);
  const countRow = db.prepare('SELECT COUNT(*) as count FROM stock_movements WHERE item_id = ?').get(id) as { count: number };
  if (countRow && countRow.count > 0) {
    throw new Error(`Cannot delete stock item "${existing.name}": it has ${countRow.count} recorded transaction movement(s).`);
  }
  return withAudit({
    db,
    entityType: 'stock_item',
    entityId: id,
    action: 'DELETE',
    loadBefore: () => existing,
    operation: () => {
      db.prepare('DELETE FROM stock_items WHERE id = ?').run(id);
      return { success: true };
    },
    loadAfter: () => null,
    context: { reason: `Deleted stock item: ${existing.name}` }
  });
}
