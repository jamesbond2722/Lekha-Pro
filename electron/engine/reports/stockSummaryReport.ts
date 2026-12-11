import type { SqliteDatabase } from '../../db/types';
import type { StockSummaryItem } from './types';
import { formatCompoundQuantity } from '../compoundUnit';
import { computeAllItemValuations } from '../inventory/valuationEngine';

function isoDayBefore(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return iso;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export function generateStockSummaryReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string; godownId?: string }
): StockSummaryItem[] {
  const items = db.prepare(`
    SELECT 
      i.*,
      sg.name as stock_group_name,
      u.symbol as unit_symbol,
      u.is_compound as unit_is_compound,
      u.conversion_factor as unit_conversion_factor,
      u1.symbol as first_unit_symbol,
      u2.symbol as second_unit_symbol
    FROM stock_items i
    LEFT JOIN stock_groups sg ON i.stock_group_id = sg.id
    LEFT JOIN units u ON i.unit_id = u.id
    LEFT JOIN units u1 ON u.first_unit_id = u1.id
    LEFT JOIN units u2 ON u.second_unit_id = u2.id
    WHERE i.is_active = 1
    ORDER BY i.name ASC
  `).all() as any[];

  const godownOpenings = new Map<string, { qty: number; val: number }>();
  const allAllocatedOpenings = new Map<string, { qty: number; val: number }>();
  if (filter?.godownId) {
    const goRows = db.prepare(`
      SELECT item_id, godown_id, opening_qty_milli, opening_value_paise FROM item_godown_opening_balances
    `).all() as any[];
    for (const r of goRows) {
      const prev = allAllocatedOpenings.get(r.item_id) || { qty: 0, val: 0 };
      allAllocatedOpenings.set(r.item_id, { qty: prev.qty + (r.opening_qty_milli || 0), val: prev.val + (r.opening_value_paise || 0) });
      if (r.godown_id === filter.godownId) {
        godownOpenings.set(r.item_id, { qty: r.opening_qty_milli || 0, val: r.opening_value_paise || 0 });
      }
    }
  }

  const queryMovements = (extraConditions: string[], extraParams: unknown[]) => {
    let sql = `
      SELECT 
        sm.item_id,
        sm.movement_type,
        SUM(sm.qty_milli) as total_qty_milli,
        SUM(sm.amount_paise) as total_amount_paise
      FROM stock_movements sm
      INNER JOIN vouchers v ON sm.voucher_id = v.id
      WHERE v.is_cancelled = 0 AND v.is_optional = 0
        AND COALESCE(v.voucher_type, '') NOT IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')
    `;
    const localParams: unknown[] = [];
    if (filter?.godownId) {
      sql += ' AND sm.godown_id = ?';
      localParams.push(filter.godownId);
    }
    for (const cond of extraConditions) sql += ` AND ${cond}`;
    localParams.push(...extraParams);
    sql += ' GROUP BY sm.item_id, sm.movement_type';
    const rows = db.prepare(sql).all(...localParams) as any[];
    const map = new Map<string, { inQty: number; inVal: number; outQty: number; outVal: number }>();
    for (const row of rows) {
      let entry = map.get(row.item_id);
      if (!entry) {
        entry = { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
        map.set(row.item_id, entry);
      }
      if (row.movement_type === 'IN') {
        entry.inQty += row.total_qty_milli || 0;
        entry.inVal += row.total_amount_paise || 0;
      } else if (row.movement_type === 'OUT') {
        entry.outQty += row.total_qty_milli || 0;
        entry.outVal += row.total_amount_paise || 0;
      }
    }
    return map;
  };

  const priorMap = filter?.fromDate
    ? queryMovements(['COALESCE(sm.voucher_date, v.date) < ?'], [filter.fromDate])
    : new Map<string, { inQty: number; inVal: number; outQty: number; outVal: number }>();

  const conditions: string[] = [];
  const params: any[] = [];
  if (filter?.fromDate) {
    conditions.push('COALESCE(sm.voucher_date, v.date) >= ?');
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    conditions.push('COALESCE(sm.voucher_date, v.date) <= ?');
    params.push(filter.toDate);
  }
  const movMap = queryMovements(conditions, params);

  // Batch-compute FIFO / Weighted Average valuation once for all active items (no N+1 queries).
  const openingValuations =
    !filter?.godownId && filter?.fromDate
      ? computeAllItemValuations(db, isoDayBefore(filter.fromDate), items)
      : null;
  const closingValuations = computeAllItemValuations(db, filter?.toDate || '2099-12-31', items);

  return items.map((item) => {
    const prior = priorMap.get(item.id) || { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
    const m = movMap.get(item.id) || { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
    const valClosing = closingValuations.get(item.id);
    const avgRatePaise = valClosing
      ? valClosing.effectiveUnitRatePaise
      : (item.standard_purchase_rate_paise || item.opening_rate_paise || 0);

    let baseOpenQty = item.opening_qty_milli || 0;
    let baseOpenVal = item.opening_value_paise || 0;
    if (filter?.godownId) {
      const explicit = godownOpenings.get(item.id);
      if (explicit) {
        baseOpenQty = explicit.qty;
        baseOpenVal = explicit.val;
      } else if (filter.godownId === 'godown_main') {
        const allocated = allAllocatedOpenings.get(item.id) || { qty: 0, val: 0 };
        baseOpenQty = Math.max(0, (item.opening_qty_milli || 0) - allocated.qty);
        baseOpenVal = Math.max(0, (item.opening_value_paise || 0) - allocated.val);
      } else {
        baseOpenQty = 0;
        baseOpenVal = 0;
      }
    }

    const isZeroCost = valClosing?.valuationMethod === 'AT_ZERO_COST';
    const valOpen = openingValuations?.get(item.id);
    const openingQty = valOpen ? valOpen.closingQtyMilli : baseOpenQty + prior.inQty - prior.outQty;
    const openingValue = isZeroCost
      ? 0
      : prior.inQty === 0 && prior.outQty === 0
        ? baseOpenVal
        : valOpen
          ? valOpen.closingValuePaise
          : Math.round((openingQty * avgRatePaise) / 1000);

    const closingQty = !filter?.godownId && valClosing ? valClosing.closingQtyMilli : openingQty + m.inQty - m.outQty;
    const closingValuePaise = isZeroCost
      ? 0
      : prior.inQty === 0 && prior.outQty === 0 && m.inQty === 0 && m.outQty === 0
        ? baseOpenVal
        : !filter?.godownId && valClosing
          ? valClosing.closingValuePaise
          : Math.round((closingQty * avgRatePaise) / 1000);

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
      stockGroupId: item.stock_group_id ?? null,
      stockGroupName: item.stock_group_name ?? null,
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
      closingValuePaise,
      valuationMethod: valClosing?.valuationMethod || 'WEIGHTED_AVG'
    };
  });
}
