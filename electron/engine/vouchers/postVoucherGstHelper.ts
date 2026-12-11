/**
 * LekhaPro: Extracted GST Line Attribution Helper for `postVoucher.ts`
 * Keeps `postVoucher.ts` cleanly under 300 lines (`AGENTS.md` rule 10).
 */

import type { SqliteDatabase } from '../../db/types';
import { recordVoucherGstLines, classifySupplyType } from '../gst/voucherGstEngine';
import { attributeHeaderTaxToLines } from '../gst/voucherGstAttribution';
import type { PostVoucherInput } from '../types';

const GST_VOUCHER_TYPES = new Set([
  'Sales',
  'Purchase',
  'Credit Note',
  'Debit Note',
  'Sales Return',
  'Purchase Return'
]);

const NON_TAXABLE_VOUCHER_TYPES = new Set([
  'Proforma Invoice',
  'Quotation',
  'Delivery Challan',
  'Sales Order',
  'Purchase Order',
  'Memorandum',
  'Reversing Journal',
  'Optional'
]);

export function recordAutoGstLinesForVoucher(
  db: SqliteDatabase,
  voucherId: string,
  input: PostVoucherInput,
  totalPaise: number
): void {
  if (NON_TAXABLE_VOUCHER_TYPES.has(input.voucherType) || !GST_VOUCHER_TYPES.has(input.voucherType) || input.isOptional) return;

  const partyMeta = input.partyLedgerId
    ? (db.prepare('SELECT gstin FROM ledgers WHERE id = ?').get(input.partyLedgerId) as { gstin?: string | null } | undefined)
    : undefined;

  const supplyType = classifySupplyType({
    partyGstin: partyMeta?.gstin,
    isInterState: Boolean(input.isInterState),
    invoiceValuePaise: totalPaise,
    isRcm: Boolean(input.isRcm)
  });

  if (input.stockMovements && input.stockMovements.length > 0) {
    const hsnRows = db.prepare('SELECT id, hsn_code FROM stock_items').all() as Array<{ id: string; hsn_code: string }>;
    const hsnMap = new Map(hsnRows.map((r) => [r.id, r.hsn_code]));
    const itemLines = input.stockMovements.map((sm, i) => {
      const rateBp = Math.round((sm.gstRatePercent || 0) * 100);
      return {
        lineNo: i + 1,
        hsn: hsnMap.get(sm.itemId) || '9999',
        taxable_paise: Math.round(sm.amountPaise || 0),
        rate_bp: rateBp,
        cgst_paise: Math.round(sm.cgstPaise || 0),
        sgst_paise: Math.round(sm.sgstPaise || 0),
        igst_paise: Math.round(sm.igstPaise || 0),
        supply_type: rateBp === 0 && !input.isRcm ? 'NIL' : supplyType
      };
    });
    const chargeLines = ((input as any).charges || [])
      .filter((c: any) => Math.round(c.amountPaise || 0) !== 0)
      .map((c: any, idx: number) => {
        const cAmt = Math.round(c.amountPaise || 0);
        const cRateBp = c.isGstApplicable ? Math.round((c.gstRatePercent || 0) * 100) : 0;
        const cTax = cRateBp > 0 ? Math.round((cAmt * cRateBp) / 10000) : 0;
        const halfTax = Math.floor(cTax / 2);
        return {
          lineNo: itemLines.length + idx + 1,
          hsn: '9965',
          taxable_paise: cAmt,
          rate_bp: cRateBp,
          cgst_paise: input.isInterState ? 0 : halfTax,
          sgst_paise: input.isInterState ? 0 : cTax - halfTax,
          igst_paise: input.isInterState ? cTax : 0,
          supply_type: cRateBp === 0 && !input.isRcm ? 'NIL' : supplyType
        };
      });
    const attributed = attributeHeaderTaxToLines(
      [...itemLines, ...chargeLines],
      {
        cgstPaise: input.cgstPaise || 0,
        sgstPaise: input.sgstPaise || 0,
        igstPaise: input.igstPaise || 0
      },
      supplyType
    );
    recordVoucherGstLines(
      db,
      voucherId,
      attributed.map((l) => ({
        lineNo: l.lineNo!,
        hsn: l.hsn!,
        taxablePaise: l.taxable_paise,
        rateBp: l.rate_bp,
        cgstPaise: l.cgst_paise,
        sgstPaise: l.sgst_paise,
        igstPaise: l.igst_paise,
        supplyType: (l.supply_type as any) || supplyType
      }))
    );
    return;
  }

  const sub = Math.round(input.subtotalPaise || 0);
  const cgst = Math.round(input.cgstPaise || 0);
  const sgst = Math.round(input.sgstPaise || 0);
  const igst = Math.round(input.igstPaise || 0);
  if (sub > 0 || cgst > 0 || sgst > 0 || igst > 0) {
    const totTax = cgst + sgst + igst;
    const rateBp = sub > 0 && totTax > 0 ? Math.round((totTax * 10000) / sub) : 0;
    recordVoucherGstLines(db, voucherId, [
      {
        lineNo: 1,
        hsn: '9999',
        taxablePaise: sub,
        rateBp,
        cgstPaise: cgst,
        sgstPaise: sgst,
        igstPaise: igst,
        supplyType: totTax === 0 && !input.isRcm ? 'NIL' : supplyType
      }
    ]);
  }
}
