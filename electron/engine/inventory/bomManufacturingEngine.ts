/**
 * LekhaPro: Bill of Materials (BOM) & Manufacturing Engine
 * Rule: Strictly < 300 lines.
 * Rule: Quantities in integer thousandths (qty_milli), money in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { allocateNextVoucherNumber } from '../voucherSeries';
import { assertVoucherNotLocked } from '../lockDates';
import type { BomRecord, BomLine, BomByproduct } from './types';

export function createOrUpdateBom(
  db: SqliteDatabase,
  input: {
    itemId: string;
    name: string;
    outputQtyMilli: number;
    lines: BomLine[];
    byproducts?: BomByproduct[];
    context?: any;
  }
): BomRecord {
  if (input.outputQtyMilli <= 0) throw new Error('BOM output quantity must be greater than zero.');
  if (input.lines.length === 0) throw new Error('BOM must have at least one component line.');

  const existing = db.prepare('SELECT id, version FROM boms WHERE item_id = ? AND name = ?')
    .get(input.itemId, input.name) as { id: string; version: number } | undefined;

  const bomId = existing ? existing.id : `bom_${crypto.randomUUID()}`;
  const version = existing ? existing.version + 1 : 1;
  const now = new Date().toISOString();

  return withAudit<BomRecord>({
    db,
    entityType: 'bom',
    entityId: bomId,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? getBomById(db, bomId) : null,
    operation: () => {
      if (existing) {
        db.prepare('UPDATE boms SET version = ?, output_qty_milli = ?, updated_at = ? WHERE id = ?')
          .run(version, input.outputQtyMilli, now, bomId);
        db.prepare('DELETE FROM bom_lines WHERE bom_id = ?').run(bomId);
        db.prepare('DELETE FROM bom_byproducts WHERE bom_id = ?').run(bomId);
      } else {
        db.prepare('INSERT INTO boms (id, item_id, name, version, output_qty_milli, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(bomId, input.itemId, input.name, version, input.outputQtyMilli, now, now);
      }

      const insertLine = db.prepare('INSERT INTO bom_lines (id, bom_id, component_item_id, qty_milli, scrap_bp) VALUES (?, ?, ?, ?, ?)');
      for (const line of input.lines) {
        insertLine.run(`bl_${crypto.randomUUID()}`, bomId, line.componentItemId, line.qtyMilli, line.scrapBp || 0);
      }

      if (input.byproducts && input.byproducts.length > 0) {
        const insertBp = db.prepare('INSERT INTO bom_byproducts (id, bom_id, byproduct_item_id, qty_milli, cost_allocation_bp) VALUES (?, ?, ?, ?, ?)');
        for (const bp of input.byproducts) {
          insertBp.run(`bb_${crypto.randomUUID()}`, bomId, bp.byproductItemId, bp.qtyMilli, bp.costAllocationBp || 0);
        }
      }

      return getBomById(db, bomId)!;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getBomById(db: SqliteDatabase, bomId: string): BomRecord | null {
  const bom = db.prepare('SELECT * FROM boms WHERE id = ?').get(bomId) as any;
  if (!bom) return null;

  const lines = db.prepare(`
    SELECT bl.*, si.name AS component_item_name
    FROM bom_lines bl
    JOIN stock_items si ON bl.component_item_id = si.id
    WHERE bl.bom_id = ?
  `).all(bomId) as any[];

  const byproducts = db.prepare(`
    SELECT bb.*, si.name AS byproduct_item_name
    FROM bom_byproducts bb
    JOIN stock_items si ON bb.byproduct_item_id = si.id
    WHERE bb.bom_id = ?
  `).all(bomId) as any[];

  return {
    id: bom.id,
    itemId: bom.item_id,
    name: bom.name,
    version: bom.version,
    outputQtyMilli: bom.output_qty_milli,
    lines: lines.map((l) => ({
      id: l.id,
      componentItemId: l.component_item_id,
      componentItemName: l.component_item_name,
      qtyMilli: l.qty_milli,
      scrapBp: l.scrap_bp
    })),
    byproducts: byproducts.map((b) => ({
      id: b.id,
      byproductItemId: b.byproduct_item_id,
      byproductItemName: b.byproduct_item_name,
      qtyMilli: b.qty_milli,
      costAllocationBp: b.cost_allocation_bp
    }))
  };
}

export function executeManufacturingJournal(
  db: SqliteDatabase,
  input: {
    bomId: string;
    producedQtyMilli: number;
    destinationGodownId: string;
    sourceGodownId: string;
    overheadCostPaise?: number;
    date: string;
    voucherId?: string;
    context?: any;
  }
): { voucherId: string; totalCostPaise: number; unitRatePaise: number } {
  const bom = getBomById(db, input.bomId);
  if (!bom) throw new Error(`BOM with id ${input.bomId} not found.`);

  const ratio = input.producedQtyMilli / bom.outputQtyMilli;
  const voucherId = input.voucherId || `vch_mfg_${crypto.randomUUID()}`;
  let totalComponentCostPaise = 0;

  return withAudit<{ voucherId: string; totalCostPaise: number; unitRatePaise: number }>({
    db,
    entityType: 'manufacturing_journal',
    entityId: voucherId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      // 1. Validate lock date & resolve Stock Journal voucher type + sequential voucher number
      const vType = db.prepare("SELECT id FROM voucher_types WHERE name = 'Stock Journal'").get() as { id: string } | undefined;
      let vTypeId = vType?.id;
      if (!vTypeId) {
        vTypeId = 'vtype_stock_journal';
        db.prepare(`
          INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, affects_stock, affects_accounts)
          VALUES ('vtype_stock_journal', 'Stock Journal', 'Journal', 'Auto', 1, 0)
        `).run();
      }

      assertVoucherNotLocked(db, {
        voucherDate: input.date,
        voucherTypeId: vTypeId,
        voucherType: 'Stock Journal',
        userId: input.context?.userId
      });

      const alloc = allocateNextVoucherNumber(db, {
        voucherType: 'Stock Journal',
        voucherDate: input.date
      });

      db.prepare(`
        INSERT INTO vouchers (
          id, voucher_type_id, voucher_type, voucher_number, date,
          narration, total_paise, is_cancelled, created_at, updated_at
        ) VALUES (?, ?, 'Stock Journal', ?, ?, ?, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(voucherId, vTypeId, alloc.voucherNumber, input.date, `Manufacturing of ${bom.name}`);

      // 2. Consume components (OUT movements)
      const insertMov = db.prepare(`
        INSERT INTO stock_movements (
          id, voucher_id, voucher_entry_index, item_id, godown_id,
          movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date
        ) VALUES (?, ?, ?, ?, ?, 'OUT', ?, ?, ?, ?, ?)
      `);

      bom.lines.forEach((line, idx) => {
        const scrapMultiplier = 1 + (line.scrapBp / 10000);
        const reqQty = Math.round(line.qtyMilli * ratio * scrapMultiplier);

        const item = db.prepare('SELECT standard_purchase_rate_paise, opening_rate_paise FROM stock_items WHERE id = ?')
          .get(line.componentItemId) as any;
        const rate = item?.standard_purchase_rate_paise || item?.opening_rate_paise || 1000;
        const amount = Math.round((reqQty * rate) / 1000);
        totalComponentCostPaise += amount;

        insertMov.run(`sm_out_${crypto.randomUUID()}`, voucherId, idx, line.componentItemId, input.sourceGodownId, reqQty, rate, amount, amount, input.date);
      });

      // 2. Add overheads and calculate finished goods cost
      const totalProductionCostPaise = totalComponentCostPaise + Math.round(input.overheadCostPaise || 0);
      const unitRatePaise = Math.round((totalProductionCostPaise * 1000) / input.producedQtyMilli);

      // 3. Produce finished good (IN movement)
      db.prepare(`
        INSERT INTO stock_movements (
          id, voucher_id, voucher_entry_index, item_id, godown_id,
          movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date
        ) VALUES (?, ?, ?, ?, ?, 'IN', ?, ?, ?, ?, ?)
      `).run(
        `sm_in_${crypto.randomUUID()}`, voucherId, bom.lines.length,
        bom.itemId, input.destinationGodownId, input.producedQtyMilli,
        unitRatePaise, totalProductionCostPaise, totalProductionCostPaise, input.date
      );

      return {
        voucherId,
        totalCostPaise: totalProductionCostPaise,
        unitRatePaise
      };
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function listBoms(db: SqliteDatabase): Array<BomRecord & { itemName: string }> {
  const rows = db.prepare(`
    SELECT b.id, si.name AS item_name
    FROM boms b
    JOIN stock_items si ON b.item_id = si.id
    ORDER BY b.name ASC
  `).all() as Array<{ id: string; item_name: string }>;

  return rows
    .map((r) => {
      const full = getBomById(db, r.id);
      return full ? { ...full, itemName: r.item_name } : null;
    })
    .filter((b): b is BomRecord & { itemName: string } => Boolean(b));
}
