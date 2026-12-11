/**
 * LekhaPro: Shared Voucher-Level GST Attribution & Repair Helper
 * Handles invoices imported/posted with 0% item rows while header CGST/SGST/IGST exists.
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { classifySupplyType, recordVoucherGstLines } from './voucherGstEngine';
import type { SupplyType } from './types';

export const STANDARD_GST_RATE_BP = [25, 300, 500, 1200, 1800, 2800];

export interface AttributableGstLine {
  lineNo?: number;
  hsn?: string;
  taxable_paise: number;
  rate_bp: number;
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
  cess_paise?: number;
  supply_type?: string | null;
  [key: string]: any;
}

export function snapGstRateBp(rawRateBp: number): number {
  const rounded = Math.round(rawRateBp || 0);
  if (rounded <= 0) return 0;
  let best = rounded;
  let bestDiff = Infinity;
  for (const slab of STANDARD_GST_RATE_BP) {
    const diff = Math.abs(rounded - slab);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = slab;
    }
  }
  return bestDiff <= 25 ? best : rounded;
}

export function distributeAmountProportional(weights: number[], totalAmount: number): number[] {
  const count = weights.length;
  if (count === 0) return [];
  const total = Math.round(totalAmount || 0);
  if (total === 0) return new Array(count).fill(0);

  const safeWeights = weights.map((w) => Math.max(0, Math.round(w || 0)));
  const totalWeight = safeWeights.reduce((s, w) => s + w, 0);
  const out = new Array(count).fill(0);
  if (totalWeight <= 0) {
    out[0] = total;
    return out;
  }

  let cumWeight = 0;
  let prevAssigned = 0;
  for (let i = 0; i < count; i++) {
    cumWeight += safeWeights[i];
    const nextAssigned = Math.round((cumWeight * total) / totalWeight);
    out[i] = nextAssigned - prevAssigned;
    prevAssigned = nextAssigned;
  }
  return out;
}

export function attributeHeaderTaxToLines<T extends AttributableGstLine>(
  lines: T[],
  headerTax: { cgstPaise?: number; sgstPaise?: number; igstPaise?: number },
  defaultSupplyType: SupplyType
): T[] {
  if (lines.length === 0) return lines;
  const hdrCgst = Math.max(0, Math.round(headerTax.cgstPaise || 0));
  const hdrSgst = Math.max(0, Math.round(headerTax.sgstPaise || 0));
  const hdrIgst = Math.max(0, Math.round(headerTax.igstPaise || 0));
  const hdrTax = hdrCgst + hdrSgst + hdrIgst;
  if (hdrTax <= 0) return lines;

  const lineTax = lines.reduce(
    (s, l) => s + Math.round(l.cgst_paise || 0) + Math.round(l.sgst_paise || 0) + Math.round(l.igst_paise || 0),
    0
  );
  const hasNonZeroRate = lines.some((l) => Math.round(l.rate_bp || 0) > 0);
  if (lineTax > 0 || hasNonZeroRate) return lines;

  const weights = lines.map((l) => Math.max(0, Math.round(l.taxable_paise || 0)));
  const totalTaxable = weights.reduce((s, w) => s + w, 0);
  const inferredRateBp = totalTaxable > 0 ? snapGstRateBp(Math.round((hdrTax * 10000) / totalTaxable)) : 0;

  const cgstShares = distributeAmountProportional(weights, hdrCgst);
  const sgstShares = distributeAmountProportional(weights, hdrSgst);
  const igstShares = distributeAmountProportional(weights, hdrIgst);

  return lines.map((l, idx) => {
    const isTaxableRow = (l.taxable_paise || 0) > 0 || (totalTaxable <= 0 && idx === 0);
    const shouldReplaceSupply = !l.supply_type || l.supply_type === 'NIL';
    return {
      ...l,
      rate_bp: isTaxableRow ? inferredRateBp : 0,
      cgst_paise: cgstShares[idx],
      sgst_paise: sgstShares[idx],
      igst_paise: igstShares[idx],
      supply_type: shouldReplaceSupply && isTaxableRow ? defaultSupplyType : l.supply_type
    };
  });
}

export function normalizeGstr3bGroupedRows(rows: any[]): any[] {
  if (rows.length === 0) return rows;
  const groups = new Map<string, any[]>();
  for (const r of rows) {
    const vid = String(r.voucher_id || '');
    if (!groups.has(vid)) groups.set(vid, []);
    groups.get(vid)!.push(r);
  }
  const out: any[] = [];
  for (const slice of groups.values()) {
    const first = slice[0];
    const defaultSupplyType = classifySupplyType({
      partyGstin: first.party_gstin,
      isInterState: Boolean(first.is_interstate),
      invoiceValuePaise: first.v_total_paise || 0,
      isRcm: Boolean(first.is_rcm)
    });
    const attributed = attributeHeaderTaxToLines(
      slice,
      {
        cgstPaise: first.v_cgst_paise || 0,
        sgstPaise: first.v_sgst_paise || 0,
        igstPaise: first.v_igst_paise || 0
      },
      defaultSupplyType
    );
    out.push(...attributed);
  }
  return out;
}

export function repairVoucherGstMismatches(
  db: SqliteDatabase,
  options?: { fromDate?: string; toDate?: string }
): { repairedCount: number; repairedVoucherIds: string[] } {
  const hasFrom = Boolean(options?.fromDate);
  const hasTo = Boolean(options?.toDate);
  let sql = `
    SELECT v.id, v.voucher_number, v.voucher_type, v.subtotal_paise, v.cgst_paise, v.sgst_paise, v.igst_paise,
           v.total_paise, v.is_interstate, v.is_rcm, pl.gstin AS party_gstin,
           COALESCE((SELECT SUM(cgst_paise + sgst_paise + igst_paise) FROM voucher_gst_lines WHERE voucher_id = v.id), 0) AS lines_tax,
           (SELECT COUNT(*) FROM voucher_gst_lines WHERE voucher_id = v.id) AS lines_count
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.voucher_type IN ('Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Sales Return', 'Purchase Return')
      AND v.is_cancelled = 0 AND v.is_optional = 0
      AND (v.cgst_paise + v.sgst_paise + v.igst_paise) > 0
  `;
  const params: any[] = [];
  if (hasFrom) { sql += ' AND v.date >= ?'; params.push(options!.fromDate); }
  if (hasTo) { sql += ' AND v.date <= ?'; params.push(options!.toDate); }

  const candidates = db.prepare(sql).all(...params) as any[];
  const repairedVoucherIds: string[] = [];

  const runRepair = db.transaction(() => {
    const zeroRateLedgers = db.prepare(
      'SELECT id, name FROM ledgers WHERE is_active = 1 AND is_tax_ledger = 1 AND (rate_bp IS NULL OR rate_bp = 0)'
    ).all() as Array<{ id: string; name: string }>;
    const updateRateStmt = db.prepare('UPDATE ledgers SET rate_bp = ?, tax_rate_percent = ? WHERE id = ?');
    for (const tl of zeroRateLedgers) {
      const m = (tl.name || '').match(/@\s*(\d+(?:\.\d+)?)\s*%/);
      if (m) {
        const pct = Number(m[1]);
        if (pct > 0 && pct <= 50) {
          updateRateStmt.run(Math.round(pct * 100), pct, tl.id);
        }
      }
    }

    const movStmt = db.prepare(`
      SELECT sm.amount_paise AS taxable_paise, sm.gst_rate_percent, sm.cgst_paise, sm.sgst_paise, sm.igst_paise,
             COALESCE(si.hsn_code, '9999') AS hsn
      FROM stock_movements sm
      LEFT JOIN stock_items si ON sm.item_id = si.id
      WHERE sm.voucher_id = ? ORDER BY sm.voucher_entry_index ASC
    `);
    for (const v of candidates) {
      const hdrTax = (v.cgst_paise || 0) + (v.sgst_paise || 0) + (v.igst_paise || 0);
      if (v.lines_count > 0 && Math.abs(hdrTax - (v.lines_tax || 0)) <= 5) continue;

      const defaultSupplyType = classifySupplyType({
        partyGstin: v.party_gstin,
        isInterState: Boolean(v.is_interstate),
        invoiceValuePaise: v.total_paise || 0,
        isRcm: Boolean(v.is_rcm)
      });
      const movs = movStmt.all(v.id) as any[];
      const chgs = db.prepare('SELECT amount_paise, gst_rate_percent, is_gst_applicable FROM voucher_charges WHERE voucher_id = ?').all(v.id) as any[];
      const chargeLines: AttributableGstLine[] = chgs
        .filter((c) => Math.round(c.amount_paise || 0) !== 0)
        .map((c, cIdx) => {
          const cAmt = Math.round(c.amount_paise || 0);
          const cRateBp = c.is_gst_applicable ? Math.round((c.gst_rate_percent || 0) * 100) : 0;
          const cTax = cRateBp > 0 ? Math.round((cAmt * cRateBp) / 10000) : 0;
          const halfTax = Math.floor(cTax / 2);
          return {
            lineNo: movs.length + cIdx + 1,
            hsn: '9965',
            taxable_paise: cAmt,
            rate_bp: cRateBp,
            cgst_paise: v.is_interstate ? 0 : halfTax,
            sgst_paise: v.is_interstate ? 0 : cTax - halfTax,
            igst_paise: v.is_interstate ? cTax : 0,
            supply_type: cRateBp === 0 && !v.is_rcm ? 'NIL' : defaultSupplyType
          };
        });
      const baseLines: AttributableGstLine[] =
        movs.length > 0
          ? [...movs.map((m, idx) => {
              const rateBp = Math.round((m.gst_rate_percent || 0) * 100);
              return {
                lineNo: idx + 1,
                hsn: m.hsn || '9999',
                taxable_paise: Math.round(m.taxable_paise || 0),
                rate_bp: rateBp,
                cgst_paise: Math.round(m.cgst_paise || 0),
                sgst_paise: Math.round(m.sgst_paise || 0),
                igst_paise: Math.round(m.igst_paise || 0),
                supply_type: rateBp === 0 && !v.is_rcm ? 'NIL' : defaultSupplyType
              };
            }), ...chargeLines]
          : [{
              lineNo: 1,
              hsn: '9999',
              taxable_paise: Math.round(v.subtotal_paise || 0),
              rate_bp: 0,
              cgst_paise: 0,
              sgst_paise: 0,
              igst_paise: 0,
              supply_type: 'NIL'
            }];

      const attributed = attributeHeaderTaxToLines(
        baseLines,
        { cgstPaise: v.cgst_paise || 0, sgstPaise: v.sgst_paise || 0, igstPaise: v.igst_paise || 0 },
        defaultSupplyType
      );
      recordVoucherGstLines(
        db,
        v.id,
        attributed.map((l, idx) => ({
          lineNo: l.lineNo || idx + 1,
          hsn: l.hsn || '9999',
          taxablePaise: Math.round(l.taxable_paise || 0),
          rateBp: Math.round(l.rate_bp || 0),
          cgstPaise: Math.round(l.cgst_paise || 0),
          sgstPaise: Math.round(l.sgst_paise || 0),
          igstPaise: Math.round(l.igst_paise || 0),
          supplyType: (l.supply_type as SupplyType) || defaultSupplyType
        }))
      );
      repairedVoucherIds.push(v.id);
    }

    if (repairedVoucherIds.length > 0) {
      db.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
        VALUES (?, 'company_settings', 'gst_lines_repair', 'update', ?, 'User', CURRENT_TIMESTAMP)
      `).run(
        `audit_${crypto.randomUUID()}`,
        JSON.stringify({ event: 'gst_lines_repair', repairedCount: repairedVoucherIds.length, voucherIds: repairedVoucherIds })
      );
    }
  });

  runRepair();
  return { repairedCount: repairedVoucherIds.length, repairedVoucherIds };
}
