import type { SqliteDatabase } from '../types';

export interface StockItemRecord {
  id: string;
  name: string;
  alias?: string | null;
  stock_group_id?: string | null;
  stock_category_id?: string | null;
  unit_id: string;
  hsn_code: string;
  gst_rate_percent: number;
  opening_qty_milli: number;
  opening_rate_paise: number;
  opening_value_paise: number;
  min_stock_level_milli: number;
  standard_selling_rate_paise: number;
  standard_purchase_rate_paise: number;
  is_active: number;
  created_at?: string;
  updated_at?: string;
}

export function getAllStockItemsQuery(db: SqliteDatabase): StockItemRecord[] {
  return db.prepare('SELECT * FROM stock_items WHERE is_active = 1 ORDER BY name ASC').all() as StockItemRecord[];
}

export function getStockItemByIdQuery(db: SqliteDatabase, id: string): StockItemRecord | null {
  const row = db.prepare('SELECT * FROM stock_items WHERE id = ?').get(id) as StockItemRecord | undefined;
  return row || null;
}

export function insertStockItemQuery(db: SqliteDatabase, item: StockItemRecord): StockItemRecord {
  const stmt = db.prepare(`
    INSERT INTO stock_items (
      id, name, alias, stock_group_id, stock_category_id, unit_id,
      hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise,
      opening_value_paise, min_stock_level_milli, standard_selling_rate_paise,
      standard_purchase_rate_paise, is_active, created_at, updated_at
    ) VALUES (
      @id, @name, @alias, @stock_group_id, @stock_category_id, @unit_id,
      @hsn_code, @gst_rate_percent, @opening_qty_milli, @opening_rate_paise,
      @opening_value_paise, @min_stock_level_milli, @standard_selling_rate_paise,
      @standard_purchase_rate_paise, @is_active, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    )
  `);

  stmt.run({
    id: item.id,
    name: item.name,
    alias: item.alias ?? null,
    stock_group_id: item.stock_group_id ?? null,
    stock_category_id: item.stock_category_id ?? null,
    unit_id: item.unit_id,
    hsn_code: item.hsn_code,
    gst_rate_percent: item.gst_rate_percent || 18,
    opening_qty_milli: Math.round(item.opening_qty_milli || 0), // Integer thousandths
    opening_rate_paise: Math.round(item.opening_rate_paise || 0), // Integer paise
    opening_value_paise: Math.round(item.opening_value_paise || 0), // Integer paise
    min_stock_level_milli: Math.round(item.min_stock_level_milli || 0),
    standard_selling_rate_paise: Math.round(item.standard_selling_rate_paise || 0),
    standard_purchase_rate_paise: Math.round(item.standard_purchase_rate_paise || 0),
    is_active: item.is_active !== undefined ? item.is_active : 1
  });

  return getStockItemByIdQuery(db, item.id)!;
}
