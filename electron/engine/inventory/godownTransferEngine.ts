/**
 * LekhaPro: Godown Transfers & In-Transit Engine
 * Rule: Strictly < 300 lines.
 * Rule: Quantities in integer thousandths (qty_milli).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { GodownTransferRecord, GodownTransferItem, TransferStatus } from './types';

export function dispatchGodownTransfer(
  db: SqliteDatabase,
  input: {
    fromGodownId: string;
    toGodownId: string;
    transferNo?: string;
    dispatchDate: string;
    items: GodownTransferItem[];
    context?: any;
  }
): GodownTransferRecord {
  if (input.fromGodownId === input.toGodownId) {
    throw new Error('Source and destination godowns must be different.');
  }
  if (input.items.length === 0) throw new Error('Transfer must have at least one item.');

  const transferId = `gt_${crypto.randomUUID()}`;
  const transferNo = input.transferNo || `TRF-${Date.now().toString().slice(-6)}`;
  const dispatchVoucherId = `vch_trf_out_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<GodownTransferRecord>({
    db,
    entityType: 'godown_transfer',
    entityId: transferId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      // 0. Ensure Stock Journal voucher type exists before referencing FK
      const existingSj = db.prepare("SELECT id FROM voucher_types WHERE id = 'vtype_stock_journal' OR name = 'Stock Journal'").get() as { id: string } | undefined;
      const stockJournalTypeId = existingSj?.id || 'vtype_stock_journal';
      if (!existingSj) {
        db.prepare(`
          INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, next_number, is_default, affects_stock, affects_accounts, is_order)
          VALUES (?, 'Stock Journal', 'Journal', 'Auto', 1, 1, 1, 0, 0)
        `).run(stockJournalTypeId);
      }

      // 1. Create Dispatch Voucher & Stock Movements (Material Out from Source)
      db.prepare(`
        INSERT INTO vouchers (
          id, voucher_type_id, voucher_type, voucher_number, date,
          narration, total_paise, is_cancelled, created_at, updated_at
        ) VALUES (?, ?, 'Stock Journal', ?, ?, ?, 0, 0, ?, ?)
      `).run(
        dispatchVoucherId, stockJournalTypeId, `DSP-${transferNo}`, input.dispatchDate,
        `Material Out transfer to godown ${input.toGodownId}`, now, now
      );

      const insertMov = db.prepare(`
        INSERT INTO stock_movements (
          id, voucher_id, voucher_entry_index, item_id, godown_id,
          movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date
        ) VALUES (?, ?, ?, ?, ?, 'OUT', ?, ?, ?, ?, ?)
      `);

      input.items.forEach((it, idx) => {
        const amountPaise = Math.round((it.dispatchedQtyMilli * it.ratePaise) / 1000);
        insertMov.run(`sm_trf_out_${crypto.randomUUID()}`, dispatchVoucherId, idx, it.itemId, input.fromGodownId, it.dispatchedQtyMilli, it.ratePaise, amountPaise, amountPaise, input.dispatchDate);
      });

      // 2. Insert transfer header
      db.prepare(`
        INSERT INTO godown_transfers (
          id, transfer_no, from_godown_id, to_godown_id, status,
          dispatch_date, dispatch_voucher_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'in_transit', ?, ?, ?, ?)
      `).run(
        transferId, transferNo, input.fromGodownId, input.toGodownId,
        input.dispatchDate, dispatchVoucherId, now, now
      );

      // 3. Insert transfer items
      const insertTrfItem = db.prepare(`
        INSERT INTO godown_transfer_items (
          id, transfer_id, item_id, dispatched_qty_milli, rate_paise
        ) VALUES (?, ?, ?, ?, ?)
      `);

      for (const it of input.items) {
        insertTrfItem.run(`gti_${crypto.randomUUID()}`, transferId, it.itemId, it.dispatchedQtyMilli, it.ratePaise);
      }

      return getGodownTransferById(db, transferId)!;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function receiveGodownTransfer(
  db: SqliteDatabase,
  input: {
    transferId: string;
    receiveDate: string;
    receivedItems?: Array<{ itemId: string; receivedQtyMilli: number }>;
    context?: any;
  }
): GodownTransferRecord {
  const trf = db.prepare('SELECT * FROM godown_transfers WHERE id = ?').get(input.transferId) as any;
  if (!trf) throw new Error(`Transfer with id ${input.transferId} not found.`);
  if (trf.status !== 'in_transit') throw new Error(`Cannot receive transfer in "${trf.status}" status.`);

  const items = db.prepare('SELECT * FROM godown_transfer_items WHERE transfer_id = ?').all(input.transferId) as any[];
  const receiptVoucherId = `vch_trf_in_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<GodownTransferRecord>({
    db,
    entityType: 'godown_transfer',
    entityId: input.transferId,
    action: 'ALTER',
    loadBefore: () => getGodownTransferById(db, input.transferId),
    operation: () => {
      // 0. Ensure Stock Journal voucher type exists before referencing FK
      const existingSj = db.prepare("SELECT id FROM voucher_types WHERE id = 'vtype_stock_journal' OR name = 'Stock Journal'").get() as { id: string } | undefined;
      const stockJournalTypeId = existingSj?.id || 'vtype_stock_journal';
      if (!existingSj) {
        db.prepare(`
          INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, next_number, is_default, affects_stock, affects_accounts, is_order)
          VALUES (?, 'Stock Journal', 'Journal', 'Auto', 1, 1, 1, 0, 0)
        `).run(stockJournalTypeId);
      }

      // 1. Create Receipt Voucher (Material In at Destination)
      db.prepare(`
        INSERT INTO vouchers (
          id, voucher_type_id, voucher_type, voucher_number, date,
          narration, total_paise, is_cancelled, created_at, updated_at
        ) VALUES (?, ?, 'Stock Journal', ?, ?, ?, 0, 0, ?, ?)
      `).run(
        receiptVoucherId, stockJournalTypeId, `RCV-${trf.transfer_no}`, input.receiveDate,
        `Material In transfer from godown ${trf.from_godown_id}`, now, now
      );

      const insertMov = db.prepare(`
        INSERT INTO stock_movements (
          id, voucher_id, voucher_entry_index, item_id, godown_id,
          movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date
        ) VALUES (?, ?, ?, ?, ?, 'IN', ?, ?, ?, ?, ?)
      `);

      const updateTrfItem = db.prepare('UPDATE godown_transfer_items SET received_qty_milli = ? WHERE id = ?');

      items.forEach((it, idx) => {
        const customRcv = input.receivedItems?.find((r) => r.itemId === it.item_id);
        const rcvQty = customRcv ? customRcv.receivedQtyMilli : it.dispatched_qty_milli;
        const amountPaise = Math.round((rcvQty * it.rate_paise) / 1000);

        insertMov.run(`sm_trf_in_${crypto.randomUUID()}`, receiptVoucherId, idx, it.item_id, trf.to_godown_id, rcvQty, it.rate_paise, amountPaise, amountPaise, input.receiveDate);
        updateTrfItem.run(rcvQty, it.id);
      });

      // 2. Mark transfer received
      db.prepare(`
        UPDATE godown_transfers SET
          status = 'received', receive_date = ?, receipt_voucher_id = ?, updated_at = ?
        WHERE id = ?
      `).run(input.receiveDate, receiptVoucherId, now, input.transferId);

      return getGodownTransferById(db, input.transferId)!;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getGodownTransferById(db: SqliteDatabase, transferId: string): GodownTransferRecord | null {
  const row = db.prepare(`
    SELECT gt.*, fg.name AS from_godown_name, tg.name AS to_godown_name
    FROM godown_transfers gt
    JOIN godowns fg ON gt.from_godown_id = fg.id
    JOIN godowns tg ON gt.to_godown_id = tg.id
    WHERE gt.id = ?
  `).get(transferId) as any;

  if (!row) return null;

  const items = db.prepare(`
    SELECT gti.*, si.name AS item_name
    FROM godown_transfer_items gti
    JOIN stock_items si ON gti.item_id = si.id
    WHERE gti.transfer_id = ?
  `).all(transferId) as any[];

  return {
    id: row.id,
    transferNo: row.transfer_no,
    fromGodownId: row.from_godown_id,
    fromGodownName: row.from_godown_name,
    toGodownId: row.to_godown_id,
    toGodownName: row.to_godown_name,
    status: row.status as TransferStatus,
    dispatchDate: row.dispatch_date,
    receiveDate: row.receive_date,
    items: items.map((i) => ({
      id: i.id,
      itemId: i.item_id,
      itemName: i.item_name,
      dispatchedQtyMilli: i.dispatched_qty_milli,
      receivedQtyMilli: i.received_qty_milli ?? undefined,
      ratePaise: i.rate_paise
    }))
  };
}

export function getGodownTransfers(
  db: SqliteDatabase,
  filters?: { status?: TransferStatus; fromGodownId?: string; toGodownId?: string }
): GodownTransferRecord[] {
  let sql = 'SELECT id FROM godown_transfers WHERE 1=1';
  const params: any[] = [];

  if (filters?.status) {
    sql += ' AND status = ?';
    params.push(filters.status);
  }
  if (filters?.fromGodownId) {
    sql += ' AND from_godown_id = ?';
    params.push(filters.fromGodownId);
  }
  if (filters?.toGodownId) {
    sql += ' AND to_godown_id = ?';
    params.push(filters.toGodownId);
  }

  sql += ' ORDER BY dispatch_date DESC';
  const rows = db.prepare(sql).all(...params) as Array<{ id: string }>;
  return rows.map((r) => getGodownTransferById(db, r.id)!);
}
