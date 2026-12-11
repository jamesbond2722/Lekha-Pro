import type { SqliteDatabase } from '../types';

export interface PriceListItem {
  id?: string;
  levelId: string;
  itemId: string;
  fromQtyMilli: number;
  ratePaise: number;
  effectiveFrom: string;
  discountBp: number;
}

export function createPriceLevel(db: SqliteDatabase, name: string): { id: string; name: string } {
  const id = `plevel_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO price_levels (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)
  `).run(id, name, now, now);

  return { id, name };
}

export function setPriceListItem(db: SqliteDatabase, item: PriceListItem): PriceListItem {
  const id = item.id || `pli_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO price_list_items (id, level_id, item_id, from_qty_milli, rate_paise, effective_from, discount_bp, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    item.levelId,
    item.itemId,
    item.fromQtyMilli || 0,
    item.ratePaise,
    item.effectiveFrom,
    item.discountBp || 0,
    now,
    now
  );

  return { ...item, id };
}

export function resolveItemRate(
  db: SqliteDatabase,
  opts: {
    levelId?: string | null;
    itemId: string;
    qtyMilli: number;
    date?: string;
  }
): { ratePaise: number; discountBp: number; source: 'price_list' | 'standard' } {
  const targetDate = opts.date || new Date().toISOString().slice(0, 10);

  if (opts.levelId) {
    const pli = db.prepare(`
      SELECT rate_paise, discount_bp
      FROM price_list_items
      WHERE level_id = ? AND item_id = ? AND from_qty_milli <= ? AND effective_from <= ?
      ORDER BY from_qty_milli DESC, effective_from DESC
      LIMIT 1
    `).get(opts.levelId, opts.itemId, opts.qtyMilli, targetDate) as any;

    if (pli) {
      return {
        ratePaise: pli.rate_paise,
        discountBp: pli.discount_bp || 0,
        source: 'price_list'
      };
    }
  }

  // Fallback to stock item standard rate
  const stockItem = db.prepare(`
    SELECT standard_selling_rate_paise FROM stock_items WHERE id = ?
  `).get(opts.itemId) as any;

  return {
    ratePaise: stockItem?.standard_selling_rate_paise || 0,
    discountBp: 0,
    source: 'standard'
  };
}

export function getLastSoldRate(
  db: SqliteDatabase,
  opts: { partyLedgerId: string; itemId: string }
): number | null {
  const last = db.prepare(`
    SELECT sm.rate_paise
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE v.party_ledger_id = ? AND sm.item_id = ? AND v.voucher_type = 'Sales' AND v.is_cancelled = 0
    ORDER BY v.date DESC, v.created_at DESC
    LIMIT 1
  `).get(opts.partyLedgerId, opts.itemId) as any;

  return last ? last.rate_paise : null;
}

export function calculateTaxInclusiveRate(
  inclusiveRatePaise: number,
  gstRateBp: number
): { baseRatePaise: number; taxPaise: number } {
  if (gstRateBp <= 0) {
    return { baseRatePaise: inclusiveRatePaise, taxPaise: 0 };
  }

  // baseRate = Math.round((inclusiveRatePaise * 10000) / (10000 + gstRateBp))
  const baseRatePaise = Math.round((inclusiveRatePaise * 10000) / (10000 + gstRateBp));
  const taxPaise = inclusiveRatePaise - baseRatePaise;

  return {
    baseRatePaise,
    taxPaise
  };
}

export function listPriceLevels(db: SqliteDatabase): Array<{ id: string; name: string }> {
  return db.prepare('SELECT id, name FROM price_levels ORDER BY name ASC').all() as Array<{ id: string; name: string }>;
}

export function listPriceListItems(
  db: SqliteDatabase,
  levelId?: string
): Array<PriceListItem & { itemName: string; levelName: string }> {
  const sql = `
    SELECT
      pli.id, pli.level_id AS levelId, pli.item_id AS itemId,
      pli.from_qty_milli AS fromQtyMilli, pli.rate_paise AS ratePaise,
      pli.effective_from AS effectiveFrom, pli.discount_bp AS discountBp,
      si.name AS itemName, pl.name AS levelName
    FROM price_list_items pli
    JOIN stock_items si ON pli.item_id = si.id
    JOIN price_levels pl ON pli.level_id = pl.id
    ${levelId ? 'WHERE pli.level_id = ?' : ''}
    ORDER BY pl.name ASC, si.name ASC, pli.from_qty_milli ASC
  `;
  const stmt = db.prepare(sql);
  return (levelId ? stmt.all(levelId) : stmt.all()) as Array<PriceListItem & { itemName: string; levelName: string }>;
}
