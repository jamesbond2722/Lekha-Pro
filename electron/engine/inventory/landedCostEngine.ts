/**
 * LekhaPro: Landed Cost Allocation Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (all integer paise), quantities integer thousandths.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { LandedCostCharge } from './types';

export function addLandedCostCharge(
  db: SqliteDatabase,
  input: {
    voucherId: string;
    chargeName: string;
    ledgerId?: string | null;
    amountPaise: number;
    allocationMethod: 'VALUE' | 'QUANTITY' | 'WEIGHT';
    context?: any;
  }
): LandedCostCharge {
  if (input.amountPaise <= 0) throw new Error('Landed cost amount must be positive.');
  const id = `lcc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<LandedCostCharge>({
    db,
    entityType: 'landed_cost',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO landed_cost_charges (id, voucher_id, charge_name, ledger_id, amount_paise, allocation_method, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, input.voucherId, input.chargeName, input.ledgerId || null, Math.round(input.amountPaise), input.allocationMethod, now);

      return db.prepare('SELECT * FROM landed_cost_charges WHERE id = ?').get(id) as LandedCostCharge;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function allocateLandedCostToVoucher(
  db: SqliteDatabase,
  voucherId: string
): Array<{
  movementId: string;
  itemId: string;
  qtyMilli: number;
  originalRatePaise: number;
  allocatedLandedPaise: number;
  effectiveRatePaise: number;
}> {
  const charges = db.prepare('SELECT * FROM landed_cost_charges WHERE voucher_id = ?').all(voucherId) as LandedCostCharge[];
  if (charges.length === 0) return [];

  const movements = db.prepare(`
    SELECT id, item_id, qty_milli, rate_paise, amount_paise
    FROM stock_movements
    WHERE voucher_id = ? AND movement_type = 'IN'
  `).all(voucherId) as Array<{ id: string; item_id: string; qty_milli: number; rate_paise: number; amount_paise: number }>;

  if (movements.length === 0) return [];

  const totalValue = movements.reduce((sum, m) => sum + m.amount_paise, 0);
  const totalQty = movements.reduce((sum, m) => sum + m.qty_milli, 0);

  const allocations = movements.map((m) => ({
    movementId: m.id,
    itemId: m.item_id,
    qtyMilli: m.qty_milli,
    originalRatePaise: m.rate_paise,
    allocatedLandedPaise: 0,
    effectiveRatePaise: m.rate_paise
  }));

  for (const chg of charges) {
    let distributed = 0;

    allocations.forEach((alloc, idx) => {
      let share = 0;
      if (idx === allocations.length - 1) {
        // Last line absorbs any integer rounding difference
        share = chg.amount_paise - distributed;
      } else {
        if (chg.allocation_method === 'QUANTITY') {
          share = Math.round((chg.amount_paise * alloc.qtyMilli) / (totalQty || 1));
        } else {
          // Default: VALUE
          const origM = movements.find((m) => m.id === alloc.movementId)!;
          share = Math.round((chg.amount_paise * origM.amount_paise) / (totalValue || 1));
        }
        distributed += share;
      }
      alloc.allocatedLandedPaise += share;
    });
  }

  // Update effective rates in stock_movements
  const updateStmt = db.prepare('UPDATE stock_movements SET rate_paise = ?, amount_paise = ?, total_paise = ? WHERE id = ?');
  const applyTx = db.transaction(() => {
    for (const alloc of allocations) {
      const orig = movements.find((m) => m.id === alloc.movementId)!;
      const totalCostPaise = orig.amount_paise + alloc.allocatedLandedPaise;
      alloc.effectiveRatePaise = Math.round((totalCostPaise * 1000) / alloc.qtyMilli);
      updateStmt.run(alloc.effectiveRatePaise, totalCostPaise, totalCostPaise, alloc.movementId);
    }
  });
  applyTx();

  return allocations;
}
