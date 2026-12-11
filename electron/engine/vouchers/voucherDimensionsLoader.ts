import type { SqliteDatabase } from '../../db/types';

/**
 * Attaches persisted bill references, additional charges, cost-centre allocations,
 * and stock movements onto vouchers returned by getAllVouchersQuery.
 */
export function attachVoucherDimensions(db: SqliteDatabase, vouchers: any[]): any[] {
  if (vouchers.length === 0) return vouchers;

  const billRows = db.prepare(`
    SELECT br.*, l.name as ledger_name
    FROM bill_references br
    LEFT JOIN ledgers l ON l.id = br.ledger_id
    ORDER BY br.rowid ASC
  `).all() as any[];

  const chargeRows = db.prepare(`
    SELECT vc.*, l.name as ledger_name
    FROM voucher_charges vc
    LEFT JOIN ledgers l ON l.id = vc.ledger_id
    ORDER BY vc.created_at ASC
  `).all() as any[];

  const ccRows = db.prepare(`
    SELECT ve.voucher_id, ve.entry_index, vecc.cost_centre_id, cc.name as cost_centre_name, vecc.amount_paise
    FROM voucher_entry_costcentres vecc
    JOIN voucher_entries ve ON ve.id = vecc.entry_id
    LEFT JOIN cost_centres cc ON cc.id = vecc.cost_centre_id
    ORDER BY ve.entry_index ASC, vecc.rowid ASC
  `).all() as any[];

  const smRows = db.prepare(`
    SELECT sm.*, si.name as item_name, si.hsn_code, u.symbol as unit_symbol, g.name as godown_name,
      (SELECT b.batch_no FROM batch_movements bm JOIN batches b ON b.id = bm.batch_id
       WHERE bm.voucher_id = sm.voucher_id AND b.item_id = sm.item_id LIMIT 1) as batch_no,
      (SELECT b.mfg_date FROM batch_movements bm JOIN batches b ON b.id = bm.batch_id
       WHERE bm.voucher_id = sm.voucher_id AND b.item_id = sm.item_id LIMIT 1) as mfg_date,
      (SELECT b.expiry_date FROM batch_movements bm JOIN batches b ON b.id = bm.batch_id
       WHERE bm.voucher_id = sm.voucher_id AND b.item_id = sm.item_id LIMIT 1) as expiry_date
    FROM stock_movements sm
    LEFT JOIN stock_items si ON si.id = sm.item_id
    LEFT JOIN units u ON u.id = si.unit_id
    LEFT JOIN godowns g ON g.id = sm.godown_id
    ORDER BY sm.voucher_entry_index ASC
  `).all() as any[];

  const serialRows = db.prepare(`
    SELECT serial_no, item_id,
      CASE WHEN sale_voucher_id IS NOT NULL THEN sale_voucher_id ELSE purchase_voucher_id END AS voucher_id
    FROM serials
    WHERE purchase_voucher_id IS NOT NULL OR sale_voucher_id IS NOT NULL
  `).all() as Array<{ serial_no: string; item_id: string; voucher_id: string }>;
  const serialMap = new Map<string, string[]>();
  for (const s of serialRows) {
    if (!s.voucher_id) continue;
    const key = `${s.voucher_id}::${s.item_id}`;
    const list = serialMap.get(key) || [];
    list.push(s.serial_no);
    serialMap.set(key, list);
  }
  for (const row of smRows) {
    row.serial_nos = serialMap.get(`${row.voucher_id}::${row.item_id}`) || [];
  }

  const group = <T extends { voucher_id: string }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const r of rows) {
      const list = map.get(r.voucher_id);
      if (list) list.push(r);
      else map.set(r.voucher_id, [r]);
    }
    return map;
  };

  const billsByVch = group(billRows);
  const chargesByVch = group(chargeRows);
  const ccByVch = group(ccRows);
  const smByVch = group(smRows);

  let tdsByVch = new Map<string, any>();
  try {
    const tdsRows = db.prepare(`
      SELECT voucher_id, party_id, section_code, base_paise, rate_bp, tds_paise
      FROM tds_deductions WHERE is_cancelled = 0
    `).all() as any[];
    tdsByVch = new Map(tdsRows.map((t) => [t.voucher_id, t]));
  } catch { /* older schema fallback */ }

  return vouchers.map((v) => ({
    ...v,
    bill_references: billsByVch.get(v.id) || [],
    charges: chargesByVch.get(v.id) || [],
    cost_centres: ccByVch.get(v.id) || [],
    stock_movements: smByVch.get(v.id) || [],
    tds_deduction: tdsByVch.get(v.id) || null
  }));
}
