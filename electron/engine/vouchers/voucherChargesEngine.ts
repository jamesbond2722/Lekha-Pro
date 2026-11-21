import type { SqliteDatabase } from '../types';

export interface VoucherChargeItem {
  id?: string;
  ledgerId: string;
  ledgerName?: string;
  amountPaise: number;
  gstRateBp?: number;
  taxableFlag?: boolean;
}

export type RoundOffMethod = 'nearest' | 'up' | 'down' | 'none';

export function calculateLineDiscount(
  grossAmountPaise: number,
  discountBp = 0,
  discountAmountPaise = 0
): { discountPaise: number; netTaxablePaise: number } {
  let discountPaise = discountAmountPaise;
  if (discountBp > 0) {
    // discountBp in basis points (10000 bp = 100%)
    discountPaise += Math.round((grossAmountPaise * discountBp) / 10000);
  }
  discountPaise = Math.min(grossAmountPaise, Math.max(0, discountPaise));
  return {
    discountPaise,
    netTaxablePaise: grossAmountPaise - discountPaise
  };
}

export function calculateRoundOff(
  amountPaise: number,
  method: RoundOffMethod = 'nearest'
): { roundedTotalPaise: number; roundOffPaise: number } {
  if (method === 'none') {
    return { roundedTotalPaise: amountPaise, roundOffPaise: 0 };
  }

  const remainderPaise = amountPaise % 100;
  if (remainderPaise === 0) {
    return { roundedTotalPaise: amountPaise, roundOffPaise: 0 };
  }

  let roundedTotalPaise = amountPaise;
  if (method === 'nearest') {
    if (remainderPaise >= 50) {
      roundedTotalPaise = amountPaise + (100 - remainderPaise);
    } else {
      roundedTotalPaise = amountPaise - remainderPaise;
    }
  } else if (method === 'up') {
    roundedTotalPaise = amountPaise + (100 - remainderPaise);
  } else if (method === 'down') {
    roundedTotalPaise = amountPaise - remainderPaise;
  }

  const roundOffPaise = roundedTotalPaise - amountPaise;
  return {
    roundedTotalPaise,
    roundOffPaise
  };
}

export function recordVoucherCharges(
  db: SqliteDatabase,
  voucherId: string,
  charges: VoucherChargeItem[]
): void {
  const stmt = db.prepare(`
    INSERT INTO voucher_charges (id, voucher_id, ledger_id, amount_paise, gst_rate_bp, taxable_flag, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();
  for (const c of charges) {
    if (!c.amountPaise) continue;
    const id = c.id || `vchg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    stmt.run(
      id,
      voucherId,
      c.ledgerId,
      c.amountPaise,
      c.gstRateBp ?? 0,
      c.taxableFlag === false ? 0 : 1,
      now,
      now
    );
  }
}

export function getVoucherCharges(
  db: SqliteDatabase,
  voucherId: string
): VoucherChargeItem[] {
  const rows = db.prepare(`
    SELECT vc.*, l.name as ledger_name
    FROM voucher_charges vc
    JOIN ledgers l ON vc.ledger_id = l.id
    WHERE vc.voucher_id = ?
    ORDER BY vc.created_at ASC
  `).all(voucherId) as any[];

  return rows.map(r => ({
    id: r.id,
    ledgerId: r.ledger_id,
    ledgerName: r.ledger_name,
    amountPaise: r.amount_paise,
    gstRateBp: r.gst_rate_bp,
    taxableFlag: r.taxable_flag === 1
  }));
}
