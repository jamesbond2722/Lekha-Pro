/**
 * LekhaPro: Serial Number Tracking Engine
 * Rule: Strictly < 300 lines.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { SerialRecord, SerialStatus } from './types';

export function registerSerialsOnPurchase(
  db: SqliteDatabase,
  input: {
    itemId: string;
    serialNos: string[];
    purchaseVoucherId?: string;
    warrantyMonths?: number;
    purchaseDate?: string;
    context?: any;
  }
): SerialRecord[] {
  const now = new Date().toISOString();
  let warrantyTo: string | null = null;

  if (input.warrantyMonths && input.warrantyMonths > 0) {
    const base = input.purchaseDate ? new Date(input.purchaseDate) : new Date();
    base.setMonth(base.getMonth() + input.warrantyMonths);
    warrantyTo = base.toISOString().slice(0, 10);
  }

  const results: SerialRecord[] = [];
  const stmt = db.prepare(`
    INSERT INTO serials (
      id, item_id, serial_no, status, purchase_voucher_id, warranty_to, created_at, updated_at
    ) VALUES (?, ?, ?, 'in_stock', ?, ?, ?, ?)
  `);

  return withAudit<SerialRecord[]>({
    db,
    entityType: 'serial_batch',
    entityId: input.purchaseVoucherId || `ser_pur_${crypto.randomUUID()}`,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      for (const sNo of input.serialNos) {
        const cleanNo = sNo.trim();
        if (!cleanNo) continue;
        const id = `ser_${crypto.randomUUID()}`;
        stmt.run(id, input.itemId, cleanNo, input.purchaseVoucherId || null, warrantyTo, now, now);
        results.push({
          id,
          item_id: input.itemId,
          serial_no: cleanNo,
          status: 'in_stock',
          purchase_voucher_id: input.purchaseVoucherId || null,
          sale_voucher_id: null,
          warranty_to: warrantyTo,
          created_at: now,
          updated_at: now
        });
      }
      return results;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function issueSerialsOnSale(
  db: SqliteDatabase,
  input: {
    itemId: string;
    serialNos: string[];
    saleVoucherId: string;
    context?: any;
  }
): void {
  const now = new Date().toISOString();

  withAudit<boolean>({
    db,
    entityType: 'serial_sale',
    entityId: input.saleVoucherId,
    action: 'ALTER',
    loadBefore: () => null,
    operation: () => {
      const updateStmt = db.prepare(`
        UPDATE serials SET
          status = 'sold', sale_voucher_id = ?, updated_at = ?
        WHERE item_id = ? AND serial_no = ? AND status = 'in_stock'
      `);

      for (const sNo of input.serialNos) {
        const res = updateStmt.run(input.saleVoucherId, now, input.itemId, sNo.trim());
        if (res.changes === 0) {
          throw new Error(`Serial number "${sNo}" is not available in stock for item.`);
        }
      }
      return true;
    },
    loadAfter: () => true,
    context: input.context
  });
}

export function updateSerialStatus(
  db: SqliteDatabase,
  input: {
    itemId: string;
    serialNo: string;
    status: SerialStatus;
    context?: any;
  }
): SerialRecord {
  const now = new Date().toISOString();

  return withAudit<SerialRecord>({
    db,
    entityType: 'serial',
    entityId: `${input.itemId}_${input.serialNo}`,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT * FROM serials WHERE item_id = ? AND serial_no = ?').get(input.itemId, input.serialNo),
    operation: () => {
      db.prepare(`
        UPDATE serials SET status = ?, updated_at = ?
        WHERE item_id = ? AND serial_no = ?
      `).run(input.status, now, input.itemId, input.serialNo);

      return db.prepare('SELECT * FROM serials WHERE item_id = ? AND serial_no = ?').get(input.itemId, input.serialNo) as SerialRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getSerialHistory(
  db: SqliteDatabase,
  itemId: string,
  serialNo: string
): SerialRecord | null {
  const row = db.prepare('SELECT * FROM serials WHERE item_id = ? AND serial_no = ?').get(itemId, serialNo) as SerialRecord | undefined;
  return row || null;
}

export function getAvailableSerials(
  db: SqliteDatabase,
  itemId: string
): string[] {
  const rows = db.prepare("SELECT serial_no FROM serials WHERE item_id = ? AND status = 'in_stock' ORDER BY serial_no ASC")
    .all(itemId) as Array<{ serial_no: string }>;
  return rows.map((r) => r.serial_no);
}

export function getWarrantyExpiryList(
  db: SqliteDatabase,
  beforeDate: string
): SerialRecord[] {
  return db.prepare("SELECT * FROM serials WHERE warranty_to IS NOT NULL AND warranty_to <= ? ORDER BY warranty_to ASC")
    .all(beforeDate) as SerialRecord[];
}
