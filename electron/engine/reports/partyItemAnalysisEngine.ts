/**
 * LekhaPro: Phase 9A — Party-Item Analysis with Margin Engine
 * Computes per-item Purchase, Sales, Returns, Effective Rate (incl. free qty),
 * Last Purchase Rate vs Current Sales Rate, and Margin (paise & basis points)
 * for either a single Ledger or an Account Group (including nested sub-groups).
 * Rule: Strictly <= 300 lines. All money in integer paise, qty in qty_milli.
 * Rounding per docs/DECISIONS.md: nearest integer paisa via Math.round().
 */

import type { SqliteDatabase } from '../../db/types';

export interface PartyItemAnalysisParams {
  scope: 'ledger' | 'group';
  targetId?: string;
  fromDate?: string;
  toDate?: string;
  voucherType?: string;
  useAlternateUnit?: boolean;
}

export interface PartyItemAnalysisRow {
  itemId: string;
  itemName: string;
  hsnCode: string;
  unitSymbol: string;
  purchaseQtyMilli: number;
  purchaseFreeQtyMilli: number;
  purchaseEffectiveRatePaise: number;
  purchaseValuePaise: number;
  salesQtyMilli: number;
  salesFreeQtyMilli: number;
  salesEffectiveRatePaise: number;
  salesValuePaise: number;
  returnQtyMilli: number;
  returnValuePaise: number;
  lastPurchaseRatePaise: number;
  currentSalesRatePaise: number;
  marginValuePaise: number;
  marginPercentBp: number; // 10000 = 100.00%
}

export interface PartyItemAnalysisResult {
  scope: 'ledger' | 'group';
  targetId: string;
  targetName: string;
  fromDate: string;
  toDate: string;
  rows: PartyItemAnalysisRow[];
  totals: {
    purchaseQtyMilli: number;
    purchaseValuePaise: number;
    salesQtyMilli: number;
    salesValuePaise: number;
    returnQtyMilli: number;
    returnValuePaise: number;
    marginValuePaise: number;
    marginPercentBp: number;
  };
}

export function computeEffectiveRatePaise(valuePaise: number, totalQtyMilli: number): number {
  if (!totalQtyMilli || totalQtyMilli <= 0) return 0;
  return Math.round((Math.abs(valuePaise) * 1000) / totalQtyMilli);
}

function collectDescendantGroupIds(db: SqliteDatabase, rootGroupId: string): string[] {
  const all = db.prepare('SELECT id, parent_id FROM account_groups').all() as Array<{ id: string; parent_id: string | null }>;
  const children = new Map<string, string[]>();
  for (const g of all) {
    if (!g.parent_id) continue;
    const arr = children.get(g.parent_id) || [];
    arr.push(g.id);
    children.set(g.parent_id, arr);
  }
  const visited = new Set<string>([rootGroupId]);
  const queue = [rootGroupId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const ch of children.get(cur) || []) {
      if (!visited.has(ch)) {
        visited.add(ch);
        queue.push(ch);
      }
    }
  }
  return Array.from(visited);
}

const RETURN_TYPES = new Set(['Credit Note', 'Debit Note', 'Sales Return', 'Purchase Return', 'Rejections In', 'Rejections Out']);
const PURCHASE_TYPES = new Set(['Purchase', 'Receipt Note', 'Material In']);
const SALES_TYPES = new Set(['Sales', 'Delivery Note']);

export function generatePartyItemAnalysis(
  db: SqliteDatabase,
  params: PartyItemAnalysisParams
): PartyItemAnalysisResult {
  const scope = params.scope === 'group' ? 'group' : 'ledger';
  const targetId = String(params.targetId || '').trim();
  const fromDate = params.fromDate || '1900-01-01';
  const toDate = params.toDate || '2999-12-31';

  let targetName = 'All Parties';
  const ledgerIds: string[] = [];

  if (targetId) {
    if (scope === 'ledger') {
      const led = db.prepare('SELECT id, name FROM ledgers WHERE id = ?').get(targetId) as { id: string; name: string } | undefined;
      if (led) {
        targetName = led.name;
        ledgerIds.push(led.id);
      }
    } else {
      const grp = db.prepare('SELECT id, name FROM account_groups WHERE id = ?').get(targetId) as { id: string; name: string } | undefined;
      if (grp) {
        targetName = grp.name;
        const gIds = collectDescendantGroupIds(db, grp.id);
        const ph = gIds.map(() => '?').join(',');
        const leds = db.prepare(`SELECT id FROM ledgers WHERE group_id IN (${ph})`).all(...gIds) as Array<{ id: string }>;
        for (const l of leds) ledgerIds.push(l.id);
      }
    }
  }

  if (targetId && ledgerIds.length === 0) {
    return {
      scope, targetId, targetName, fromDate, toDate, rows: [],
      totals: { purchaseQtyMilli: 0, purchaseValuePaise: 0, salesQtyMilli: 0, salesValuePaise: 0, returnQtyMilli: 0, returnValuePaise: 0, marginValuePaise: 0, marginPercentBp: 0 }
    };
  }

  const where: string[] = [
    'v.is_cancelled = 0',
    'COALESCE(v.is_optional, 0) = 0',
    'v.date >= ?',
    'v.date <= ?'
  ];
  const args: any[] = [fromDate, toDate];

  if (params.voucherType && params.voucherType.trim()) {
    where.push('v.voucher_type = ?');
    args.push(params.voucherType.trim());
  }

  if (ledgerIds.length > 0) {
    const ph = ledgerIds.map(() => '?').join(',');
    where.push(`(v.party_ledger_id IN (${ph}) OR EXISTS (SELECT 1 FROM voucher_entries ve WHERE ve.voucher_id = v.id AND ve.ledger_id IN (${ph})))`);
    args.push(...ledgerIds, ...ledgerIds);
  }

  const rawRows = db
    .prepare(
      `SELECT sm.item_id, sm.movement_type, sm.qty_milli, COALESCE(sm.free_qty_milli, 0) AS free_qty_milli,
              sm.rate_paise, sm.amount_paise, v.voucher_type, v.date,
              si.name AS item_name, COALESCE(si.hsn_code, '') AS hsn_code,
              COALESCE(si.standard_purchase_rate_paise, 0) AS std_pur_rate,
              COALESCE(si.standard_selling_rate_paise, 0) AS std_sal_rate,
              COALESCE(si.alternate_unit_conversion_factor, 0) AS alt_conv,
              COALESCE(u.symbol, 'NOS') AS unit_symbol,
              COALESCE(au.symbol, '') AS alt_unit_symbol
       FROM stock_movements sm
       JOIN vouchers v ON v.id = sm.voucher_id
       JOIN stock_items si ON si.id = sm.item_id
       LEFT JOIN units u ON u.id = si.unit_id
       LEFT JOIN units au ON au.id = si.alternate_unit_id
       WHERE ${where.join(' AND ')}
       ORDER BY v.date ASC, v.id ASC`
    )
    .all(...args) as any[];

  type Acc = {
    itemId: string; itemName: string; hsnCode: string; unitSymbol: string;
    convFactor: number;
    purQty: number; purFree: number; purVal: number;
    salQty: number; salFree: number; salVal: number;
    retQty: number; retVal: number;
    lastPurRate: number; curSalRate: number;
  };
  const map = new Map<string, Acc>();

  for (const r of rawRows) {
    const useAlt = Boolean(params.useAlternateUnit) && Number(r.alt_conv) > 0 && Boolean(r.alt_unit_symbol);
    const conv = useAlt ? Number(r.alt_conv) : 1;
    let acc = map.get(r.item_id);
    if (!acc) {
      acc = {
        itemId: r.item_id,
        itemName: r.item_name || '',
        hsnCode: r.hsn_code || '',
        unitSymbol: useAlt ? r.alt_unit_symbol : r.unit_symbol,
        convFactor: conv,
        purQty: 0, purFree: 0, purVal: 0,
        salQty: 0, salFree: 0, salVal: 0,
        retQty: 0, retVal: 0,
        lastPurRate: Math.round((r.std_pur_rate || 0) * conv),
        curSalRate: Math.round((r.std_sal_rate || 0) * conv)
      };
      map.set(r.item_id, acc);
    }

    const q = conv > 1 ? Math.round((r.qty_milli || 0) / conv) : Math.round(r.qty_milli || 0);
    const fq = conv > 1 ? Math.round((r.free_qty_milli || 0) / conv) : Math.round(r.free_qty_milli || 0);
    const val = Math.round(r.amount_paise || 0);
    const rate = Math.round((r.rate_paise || 0) * conv);
    const vt = String(r.voucher_type || '');

    if (RETURN_TYPES.has(vt)) {
      acc.retQty += q + fq;
      acc.retVal += val;
    } else if (PURCHASE_TYPES.has(vt) || (r.movement_type === 'IN' && !SALES_TYPES.has(vt))) {
      acc.purQty += q;
      acc.purFree += fq;
      acc.purVal += val;
      if (rate > 0) acc.lastPurRate = rate;
    } else if (SALES_TYPES.has(vt) || r.movement_type === 'OUT') {
      acc.salQty += q;
      acc.salFree += fq;
      acc.salVal += val;
      if (rate > 0) acc.curSalRate = rate;
    }
  }

  const rows: PartyItemAnalysisRow[] = [];
  let totPurQty = 0, totPurVal = 0, totSalQty = 0, totSalVal = 0, totRetQty = 0, totRetVal = 0, totMarginVal = 0;

  for (const a of Array.from(map.values()).sort((x, y) => x.itemName.localeCompare(y.itemName))) {
    const purEffRate = computeEffectiveRatePaise(a.purVal, a.purQty + a.purFree);
    const salEffRate = computeEffectiveRatePaise(a.salVal, a.salQty + a.salFree);
    const unitCostPaise = purEffRate > 0 ? purEffRate : a.lastPurRate;
    const totalSoldQty = a.salQty + a.salFree;
    const costOfSoldPaise = totalSoldQty > 0 && unitCostPaise > 0 ? Math.round((totalSoldQty * unitCostPaise) / 1000) : 0;
    const marginVal = a.salVal > 0 ? a.salVal - costOfSoldPaise : 0;
    const marginBp = a.salVal > 0 ? Math.round((marginVal * 10000) / a.salVal) : 0;

    rows.push({
      itemId: a.itemId,
      itemName: a.itemName,
      hsnCode: a.hsnCode,
      unitSymbol: a.unitSymbol,
      purchaseQtyMilli: a.purQty,
      purchaseFreeQtyMilli: a.purFree,
      purchaseEffectiveRatePaise: purEffRate,
      purchaseValuePaise: a.purVal,
      salesQtyMilli: a.salQty,
      salesFreeQtyMilli: a.salFree,
      salesEffectiveRatePaise: salEffRate,
      salesValuePaise: a.salVal,
      returnQtyMilli: a.retQty,
      returnValuePaise: a.retVal,
      lastPurchaseRatePaise: a.lastPurRate,
      currentSalesRatePaise: a.curSalRate,
      marginValuePaise: marginVal,
      marginPercentBp: marginBp
    });

    totPurQty += a.purQty;
    totPurVal += a.purVal;
    totSalQty += a.salQty;
    totSalVal += a.salVal;
    totRetQty += a.retQty;
    totRetVal += a.retVal;
    totMarginVal += marginVal;
  }

  return {
    scope,
    targetId,
    targetName,
    fromDate,
    toDate,
    rows,
    totals: {
      purchaseQtyMilli: totPurQty,
      purchaseValuePaise: totPurVal,
      salesQtyMilli: totSalQty,
      salesValuePaise: totSalVal,
      returnQtyMilli: totRetQty,
      returnValuePaise: totRetVal,
      marginValuePaise: totMarginVal,
      marginPercentBp: totSalVal > 0 ? Math.round((totMarginVal * 10000) / totSalVal) : 0
    }
  };
}
