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
  orderedQtyMilli: number;
  fulfilledQtyMilli: number;
  pendingQtyMilli: number;
  isComplete: boolean;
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
  const upstream = db.prepare(`
    SELECT * FROM voucher_links WHERE to_voucher_id = ?
  `).all(voucherId) as VoucherLinkRecord[];

  const downstream = db.prepare(`
    SELECT * FROM voucher_links WHERE from_voucher_id = ?
  `).all(voucherId) as VoucherLinkRecord[];

  return { upstream, downstream };
}

export function getPendingOrderItems(
  db: SqliteDatabase,
  orderVoucherId: string
): PendingOrderItem[] {
  // 1. Get original items from stock_movements of the order voucher
  const items = db.prepare(`
    SELECT sm.item_id, si.name as item_name, SUM(sm.qty_milli) as ordered_qty_milli
    FROM stock_movements sm
    JOIN stock_items si ON sm.item_id = si.id
    WHERE sm.voucher_id = ?
    GROUP BY sm.item_id
  `).all(orderVoucherId) as { item_id: string; item_name: string; ordered_qty_milli: number }[];

  // 2. Check if order was closed short
  const isClosedShort = db.prepare(`
    SELECT 1 FROM voucher_links WHERE from_voucher_id = ? AND status = 'closed_short' LIMIT 1
  `).get(orderVoucherId);

  if (isClosedShort) {
    return items.map((item) => ({
      itemId: item.item_id,
      itemName: item.item_name,
      orderedQtyMilli: item.ordered_qty_milli,
      fulfilledQtyMilli: item.ordered_qty_milli,
      pendingQtyMilli: 0,
      isComplete: true
    }));
  }

  // 3. Sum up fulfilled quantities from all downstream links
  const links = db.prepare(`
    SELECT qty_milli_map_json
    FROM voucher_links
    WHERE from_voucher_id = ? AND status != 'closed_short'
  `).all(orderVoucherId) as { qty_milli_map_json: string | null }[];

  const fulfilledMap: Record<string, number> = {};
  for (const l of links) {
    if (l.qty_milli_map_json) {
      try {
        const parsed = JSON.parse(l.qty_milli_map_json);
        for (const [itemId, qty] of Object.entries(parsed)) {
          fulfilledMap[itemId] = (fulfilledMap[itemId] || 0) + Number(qty);
        }
      } catch (e) {
        // ignore
      }
    }
  }

  return items.map((item) => {
    const fulfilled = fulfilledMap[item.item_id] || 0;
    const pending = Math.max(0, item.ordered_qty_milli - fulfilled);
    return {
      itemId: item.item_id,
      itemName: item.item_name,
      orderedQtyMilli: item.ordered_qty_milli,
      fulfilledQtyMilli: fulfilled,
      pendingQtyMilli: pending,
      isComplete: pending === 0
    };
  });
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
      db.prepare(`
        UPDATE voucher_links SET status = 'closed_short', updated_at = ? WHERE from_voucher_id = ?
      `).run(new Date().toISOString(), opts.orderVoucherId);

      db.prepare(`
        UPDATE vouchers SET narration = COALESCE(narration, '') || ' [Closed Short: ' || ? || ']', updated_at = ? WHERE id = ?
      `).run(opts.reason, new Date().toISOString(), opts.orderVoucherId);
    },
    loadAfter: () => db.prepare('SELECT narration FROM vouchers WHERE id = ?').get(opts.orderVoucherId),
    context: {
      userId: opts.performedBy || 'system',
      reason: `Order closed short: ${opts.reason}`
    }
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
  if (filter?.orderType) {
    sql += ' AND v.voucher_type = ?';
    params.push(filter.orderType);
  }
  if (filter?.partyId) {
    sql += ' AND v.party_ledger_id = ?';
    params.push(filter.partyId);
  }
  sql += ' ORDER BY v.date ASC';

  const orders = db.prepare(sql).all(...params) as any[];
  const reportRows: any[] = [];

  for (const order of orders) {
    const items = getPendingOrderItems(db, order.id);
    const hasPending = items.some(i => !i.isComplete);
    if (hasPending) {
      reportRows.push({
        ...order,
        items
      });
    }
  }

  return reportRows;
}
