import type { SqliteDatabase } from '../types';
import { withAudit } from '../audit/withAudit';

export interface VoucherLinkRecord {
  id: string;
  from_voucher_id: string;
  to_voucher_id: string;
  qty_milli_map_json?: string | null;
  status: 'linked' | 'partial' | 'completed' | 'closed_short';
  created_at: string;
  updated_at: string;
}

export interface PendingOrderItem {
  itemId: string;
  itemName: string;
  hsnCode?: string;
  unitSymbol?: string;
  godownId?: string | null;
  ratePaise?: number;
  gstRatePercent?: number;
  orderedQtyMilli: number;
  fulfilledQtyMilli: number;
  pendingQtyMilli: number;
  isComplete: boolean;
}

export interface PendingLinkableDocument {
  id: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  partyLedgerId: string | null;
  partyName: string;
  totalPaise: number;
  stockAlreadyPosted: boolean;
  items: PendingOrderItem[];
}

export const STOCK_POSTED_NOTE_TYPES = new Set([
  'Receipt Note',
  'Delivery Note',
  'Material In',
  'Material Out'
]);

export function isStockPostedSourceNote(db: SqliteDatabase, sourceVoucherId?: string | null): boolean {
  const id = String(sourceVoucherId || '').trim();
  if (!id) return false;
  const row = db
    .prepare('SELECT voucher_type, is_cancelled FROM vouchers WHERE id = ?')
    .get(id) as { voucher_type: string; is_cancelled: number } | undefined;
  if (!row || row.is_cancelled === 1) return false;
  return STOCK_POSTED_NOTE_TYPES.has(row.voucher_type);
}

export function linkVouchers(
  db: SqliteDatabase,
  opts: {
    fromVoucherId: string;
    toVoucherId: string;
    qtyMilliMap?: Record<string, number>;
    status?: 'linked' | 'partial' | 'completed' | 'closed_short';
    performedBy?: string;
  }
): VoucherLinkRecord {
  const id = `vlink_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const qtyJson = opts.qtyMilliMap ? JSON.stringify(opts.qtyMilliMap) : null;
  const status = opts.status || 'linked';

  return withAudit({
    db,
    entityType: 'VOUCHER_LINK',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO voucher_links (id, from_voucher_id, to_voucher_id, qty_milli_map_json, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, opts.fromVoucherId, opts.toVoucherId, qtyJson, status, now, now);

      return db.prepare(`SELECT * FROM voucher_links WHERE id = ?`).get(id) as VoucherLinkRecord;
    },
    loadAfter: (res) => res,
    context: {
      userId: opts.performedBy || 'system',
      reason: `Linked voucher ${opts.fromVoucherId} to ${opts.toVoucherId}`
    }
  });
}

export function getVoucherLinks(
  db: SqliteDatabase,
  voucherId: string
): { upstream: VoucherLinkRecord[]; downstream: VoucherLinkRecord[] } {
  const upstream = db.prepare(`SELECT * FROM voucher_links WHERE to_voucher_id = ?`).all(voucherId) as VoucherLinkRecord[];
  const downstream = db.prepare(`SELECT * FROM voucher_links WHERE from_voucher_id = ?`).all(voucherId) as VoucherLinkRecord[];
  return { upstream, downstream };
}

function loadSourceDocumentLines(db: SqliteDatabase, voucherId: string) {
  let rows: any[] = [];
  try {
    rows = db.prepare(`
      SELECT ol.item_id, si.name AS item_name, COALESCE(si.hsn_code, '') AS hsn_code,
             COALESCE(u.symbol, 'Pcs') AS unit_symbol, ol.godown_id,
             MAX(ol.rate_paise) AS rate_paise, MAX(ol.gst_rate_percent) AS gst_rate_percent,
             SUM(ol.qty_milli) AS ordered_qty_milli
      FROM voucher_order_lines ol
      JOIN stock_items si ON ol.item_id = si.id
      LEFT JOIN units u ON u.id = si.unit_id
      WHERE ol.voucher_id = ?
      GROUP BY ol.item_id
    `).all(voucherId) as any[];
  } catch {
    rows = [];
  }
  if (rows.length > 0) return rows;

  return db.prepare(`
    SELECT sm.item_id, si.name AS item_name, COALESCE(si.hsn_code, '') AS hsn_code,
           COALESCE(u.symbol, 'Pcs') AS unit_symbol, sm.godown_id,
           MAX(sm.rate_paise) AS rate_paise, MAX(sm.gst_rate_percent) AS gst_rate_percent,
           SUM(sm.qty_milli) AS ordered_qty_milli
    FROM stock_movements sm
    JOIN stock_items si ON sm.item_id = si.id
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE sm.voucher_id = ?
    GROUP BY sm.item_id
  `).all(voucherId) as any[];
}

export function getPendingOrderItems(
  db: SqliteDatabase,
  orderVoucherId: string
): PendingOrderItem[] {
  const items = loadSourceDocumentLines(db, orderVoucherId);

  const isClosedShort = db.prepare(`
    SELECT 1 FROM voucher_links WHERE from_voucher_id = ? AND status = 'closed_short' LIMIT 1
  `).get(orderVoucherId);

  if (isClosedShort) {
    return items.map((item) => ({
      itemId: item.item_id,
      itemName: item.item_name,
      hsnCode: item.hsn_code,
      unitSymbol: item.unit_symbol,
      godownId: item.godown_id,
      ratePaise: item.rate_paise,
      gstRatePercent: item.gst_rate_percent,
      orderedQtyMilli: item.ordered_qty_milli,
      fulfilledQtyMilli: item.ordered_qty_milli,
      pendingQtyMilli: 0,
      isComplete: true
    }));
  }

  const links = db.prepare(`
    SELECT vl.qty_milli_map_json
    FROM voucher_links vl
    LEFT JOIN vouchers tv ON tv.id = vl.to_voucher_id
    WHERE vl.from_voucher_id = ?
      AND vl.status != 'closed_short'
      AND COALESCE(tv.is_cancelled, 0) = 0
  `).all(orderVoucherId) as { qty_milli_map_json: string | null }[];

  const fulfilledMap: Record<string, number> = {};
  for (const l of links) {
    if (l.qty_milli_map_json) {
      try {
        const parsed = JSON.parse(l.qty_milli_map_json);
        for (const [itemId, qty] of Object.entries(parsed)) {
          fulfilledMap[itemId] = (fulfilledMap[itemId] || 0) + Number(qty);
        }
      } catch {
        // ignore malformed map
      }
    }
  }

  return items.map((item) => {
    const fulfilled = fulfilledMap[item.item_id] || 0;
    const pending = Math.max(0, item.ordered_qty_milli - fulfilled);
    return {
      itemId: item.item_id,
      itemName: item.item_name,
      hsnCode: item.hsn_code,
      unitSymbol: item.unit_symbol,
      godownId: item.godown_id,
      ratePaise: item.rate_paise,
      gstRatePercent: item.gst_rate_percent,
      orderedQtyMilli: item.ordered_qty_milli,
      fulfilledQtyMilli: fulfilled,
      pendingQtyMilli: pending,
      isComplete: pending === 0
    };
  });
}

export function listPendingLinkableDocuments(
  db: SqliteDatabase,
  params: { targetVoucherType: string; partyLedgerId?: string }
): PendingLinkableDocument[] {
  const allowedTypes =
    params.targetVoucherType === 'Purchase'
      ? ['Receipt Note', 'Purchase Order']
      : params.targetVoucherType === 'Sales'
        ? ['Delivery Note', 'Sales Order', 'Quotation', 'Proforma Invoice']
        : [];
  if (allowedTypes.length === 0) return [];

  const ph = allowedTypes.map(() => '?').join(',');
  const conds = [`v.voucher_type IN (${ph})`, 'v.is_cancelled = 0'];
  const args: any[] = [...allowedTypes];
  if (params.partyLedgerId) {
    conds.push('v.party_ledger_id = ?');
    args.push(params.partyLedgerId);
  }

  const docs = db.prepare(`
    SELECT v.id, v.voucher_number, v.voucher_type, v.date, v.party_ledger_id,
           COALESCE(pl.name, 'Direct Party') AS party_name, v.total_paise
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE ${conds.join(' AND ')}
    ORDER BY v.date DESC, v.voucher_number DESC
  `).all(...args) as any[];

  const out: PendingLinkableDocument[] = [];
  for (const d of docs) {
    const items = getPendingOrderItems(db, d.id).filter((i) => !i.isComplete && i.pendingQtyMilli > 0);
    if (items.length === 0) continue;
    out.push({
      id: d.id,
      voucherNumber: d.voucher_number,
      voucherType: d.voucher_type,
      date: d.date,
      partyLedgerId: d.party_ledger_id || null,
      partyName: d.party_name,
      totalPaise: d.total_paise || 0,
      stockAlreadyPosted: STOCK_POSTED_NOTE_TYPES.has(d.voucher_type),
      items
    });
  }
  return out;
}

export function closeOrderShort(
  db: SqliteDatabase,
  opts: { orderVoucherId: string; reason: string; performedBy?: string }
): void {
  withAudit({
    db,
    entityType: 'VOUCHER',
    entityId: opts.orderVoucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT narration FROM vouchers WHERE id = ?').get(opts.orderVoucherId),
    operation: () => {
      db.prepare(`UPDATE voucher_links SET status = 'closed_short', updated_at = ? WHERE from_voucher_id = ?`).run(new Date().toISOString(), opts.orderVoucherId);
      db.prepare(`UPDATE vouchers SET narration = COALESCE(narration, '') || ' [Closed Short: ' || ? || ']', updated_at = ? WHERE id = ?`).run(opts.reason, new Date().toISOString(), opts.orderVoucherId);
    },
    loadAfter: () => db.prepare('SELECT narration FROM vouchers WHERE id = ?').get(opts.orderVoucherId),
    context: { userId: opts.performedBy || 'system', reason: `Order closed short: ${opts.reason}` }
  });
}

export function getPendingOrdersReport(
  db: SqliteDatabase,
  filter?: { orderType?: 'Sales Order' | 'Purchase Order'; partyId?: string }
): any[] {
  let sql = `
    SELECT v.id, v.voucher_number, v.voucher_type, v.date, v.party_ledger_id, pl.name as party_name, v.total_paise
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.voucher_type IN ('Sales Order', 'Purchase Order') AND v.is_cancelled = 0
  `;
  const params: any[] = [];
  if (filter?.orderType) { sql += ' AND v.voucher_type = ?'; params.push(filter.orderType); }
  if (filter?.partyId) { sql += ' AND v.party_ledger_id = ?'; params.push(filter.partyId); }
  sql += ' ORDER BY v.date ASC';

  const orders = db.prepare(sql).all(...params) as any[];
  const reportRows: any[] = [];
  for (const order of orders) {
    const items = getPendingOrderItems(db, order.id);
    if (items.some((i) => !i.isComplete)) {
      reportRows.push({ ...order, items });
    }
  }
  return reportRows;
}
