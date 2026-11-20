import type { SqliteDatabase } from '../../db/types';
import type { StockSummaryItem } from './types';
import { formatCompoundQuantity } from '../compoundUnit';

export function generateStockSummaryReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): StockSummaryItem[] {
  const items = db.prepare(`
    SELECT 
      i.*,
      u.symbol as unit_symbol,
      u.is_compound as unit_is_compound,
      u.conversion_factor as unit_conversion_factor,
      u1.symbol as first_unit_symbol,
      u2.symbol as second_unit_symbol
    FROM stock_items i
    LEFT JOIN units u ON i.unit_id = u.id
    LEFT JOIN units u1 ON u.first_unit_id = u1.id
    LEFT JOIN units u2 ON u.second_unit_id = u2.id
    WHERE i.is_active = 1
    ORDER BY i.name ASC
  `).all() as any[];

  let movementSql = `
    SELECT 
      sm.item_id,
      sm.movement_type,
      SUM(sm.qty_milli) as total_qty_milli,
      SUM(sm.amount_paise) as total_amount_paise
    FROM stock_movements sm
    INNER JOIN vouchers v ON sm.voucher_id = v.id
    WHERE v.is_cancelled = 0
  `;
  const params: any[] = [];

  if (filter?.fromDate) {
    movementSql += ' AND v.date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    movementSql += ' AND v.date <= ?';
    params.push(filter.toDate);
  }

  movementSql += ' GROUP BY sm.item_id, sm.movement_type';

  const movementRows = db.prepare(movementSql).all(...params) as any[];

  const movMap = new Map<string, { inQty: number; inVal: number; outQty: number; outVal: number }>();
  for (const row of movementRows) {
    let entry = movMap.get(row.item_id);
    if (!entry) {
      entry = { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
      movMap.set(row.item_id, entry);
    }
    if (row.movement_type === 'IN') {
      entry.inQty += row.total_qty_milli;
      entry.inVal += row.total_amount_paise;
    } else if (row.movement_type === 'OUT') {
      entry.outQty += row.total_qty_milli;
      entry.outVal += row.total_amount_paise;
    }
  }

  return items.map((item) => {
    const m = movMap.get(item.id) || { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
    const openingQty = item.opening_qty_milli || 0;
    const openingValue = item.opening_value_paise || 0;

    const closingQty = openingQty + m.inQty - m.outQty;
    const avgRatePaise = item.standard_purchase_rate_paise || item.opening_rate_paise || 0;
    const closingValuePaise = Math.round((Math.max(0, closingQty) * avgRatePaise) / 1000);

    let compoundDisplay: string | undefined = undefined;
    let displayClosingQty: string = `${closingQty / 1000} ${item.unit_symbol || 'Pcs'}`;

    if (item.unit_is_compound && item.unit_conversion_factor && item.first_unit_symbol && item.second_unit_symbol) {
      const formatted = formatCompoundQuantity(
        closingQty,
        item.second_unit_symbol,
        {
          firstUnitSymbol: item.first_unit_symbol,
          conversionFactor: item.unit_conversion_factor,
          secondUnitSymbol: item.second_unit_symbol
        }
      );
      compoundDisplay = formatted.compoundString;
      displayClosingQty = formatted.displayString;
    }

    return {
      id: item.id,
      name: item.name,
      alias: item.alias,
      hsnCode: item.hsn_code,
      unitSymbol: item.unit_symbol || 'Pcs',
      compoundDisplay,
      displayClosingQty,
      openingQtyMilli: openingQty,
      openingValuePaise: openingValue,
      inwardQtyMilli: m.inQty,
      inwardValuePaise: m.inVal,
      outwardQtyMilli: m.outQty,
      outwardValuePaise: m.outVal,
      closingQtyMilli: closingQty,
      avgRatePaise,
      closingValuePaise
    };
  });
}
