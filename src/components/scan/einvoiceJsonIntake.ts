import type { Bp, Field, Paise, QtyMilli, ScanInvoice, ScanLine } from '../../../scan-engine/src/core/types';
import { parseQty, rupeesToPaise } from '../../utils/formatters';
import { parseIrpDateToIso } from './qrReader';

function exactField<T>(value: T | null): Field<T> {
  return {
    value,
    confidence: value === null ? 0 : 1,
    status: value === null ? 'missing' : 'ok',
  };
}

/** Detects whether a parsed JSON object is an Indian GST IRP e-invoice payload. */
export function isGstEinvoiceJson(obj: unknown): boolean {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const r = obj as Record<string, unknown>;
  return Boolean(r.SellerDtls && r.BuyerDtls && r.DocDtls && r.ValDtls);
}

/**
 * Validates and converts an Indian GST IRP e-invoice JSON object into a ScanInvoice
 * with integer paise amounts and qty_milli quantities (L0 exact intake).
 */
export function parseEinvoiceJsonToScanInvoice(raw: unknown): ScanInvoice {
  if (!isGstEinvoiceJson(raw)) {
    throw new Error('Not a valid GST e-invoice JSON (missing SellerDtls, BuyerDtls, DocDtls, or ValDtls).');
  }
  const root = raw as Record<string, any>;
  const seller = root.SellerDtls || {};
  const buyer = root.BuyerDtls || {};
  const doc = root.DocDtls || {};
  const val = root.ValDtls || {};
  const tran = root.TranDtls || {};
  const itemList: any[] = Array.isArray(root.ItemList) ? root.ItemList : [];

  const sellerGstin = String(seller.Gstin || '').trim().toUpperCase();
  const buyerGstin = String(buyer.Gstin || '').trim().toUpperCase();
  const sellerState = String(seller.Stcd || sellerGstin.slice(0, 2) || '').trim();
  const posState = String(buyer.Pos || buyer.Stcd || buyerGstin.slice(0, 2) || '').trim();
  const isInter = Boolean(sellerState && posState && sellerState !== posState);

  const lines: ScanLine[] = itemList.map((it, idx) => {
    let qtyMilli: QtyMilli = 1000;
    try {
      qtyMilli = parseQty(String(it.Qty ?? 1)) || 1000;
    } catch {
      qtyMilli = 1000;
    }
    const ratePaise: Paise = rupeesToPaise(it.UnitPrice ?? 0);
    const discPaise: Paise = rupeesToPaise(it.Discount ?? 0);
    const taxablePaise: Paise = rupeesToPaise(it.AssAmt ?? 0);
    const gstRateBp: Bp = Math.round((Number(it.GstRt ?? 0) || 0) * 100);
    const cgstPaise: Paise = rupeesToPaise(it.CgstAmt ?? 0);
    const sgstPaise: Paise = rupeesToPaise(it.SgstAmt ?? 0);
    const igstPaise: Paise = rupeesToPaise(it.IgstAmt ?? 0);
    const cessPaise: Paise = rupeesToPaise(it.CesAmt ?? 0);
    const totItemPaise: Paise = rupeesToPaise(it.TotItemVal ?? 0) || (taxablePaise + cgstPaise + sgstPaise + igstPaise + cessPaise);

    return {
      lineNo: Number(it.SlNo) || idx + 1,
      description: exactField(String(it.PrdDesc || `Item ${idx + 1}`).trim()),
      hsn: exactField(String(it.HsnCd || '').trim() || null),
      qtyMilli: exactField(qtyMilli),
      unit: exactField(String(it.Unit || '').trim() || null),
      ratePaise: exactField(ratePaise),
      discountPaise: exactField(discPaise),
      taxableValuePaise: exactField(taxablePaise),
      gstRateBp: exactField(gstRateBp),
      cgstPaise: exactField(cgstPaise),
      sgstPaise: exactField(sgstPaise),
      igstPaise: exactField(igstPaise),
      cessPaise: exactField(cessPaise),
      amountPaise: exactField(totItemPaise),
    };
  });

  const docType = String(doc.Typ || 'INV').toUpperCase();
  const kind: ScanInvoice['kind'] = docType === 'CRN' ? 'credit_note' : docType === 'DBN' ? 'debit_note' : 'tax_invoice';
  const invoiceDateIso = parseIrpDateToIso(String(doc.Dt || ''));

  return {
    id: `einv_${Date.now()}`,
    kind,
    direction: 'purchase',
    pages: [1, 1],
    supplier: {
      name: exactField(String(seller.TrdNm || seller.LglNm || '').trim() || null),
      gstin: exactField(sellerGstin || null),
      pan: exactField(sellerGstin.length === 15 ? sellerGstin.slice(2, 12) : null),
      stateCode: exactField(sellerState || null),
    },
    buyer: {
      name: exactField(String(buyer.TrdNm || buyer.LglNm || '').trim() || null),
      gstin: exactField(buyerGstin || null),
      pan: exactField(buyerGstin.length === 15 ? buyerGstin.slice(2, 12) : null),
      stateCode: exactField(posState || null),
    },
    invoiceNo: exactField(String(doc.No || '').trim() || null),
    invoiceDate: exactField(invoiceDateIso || null),
    placeOfSupplyState: exactField(posState || null),
    reverseCharge: String(tran.RegRev || 'N').toUpperCase() === 'Y',
    irn: root.Irn ? exactField(String(root.Irn)) : undefined,
    taxMode: isInter ? 'inter' : 'intra',
    priceIncludesTax: false,
    lines,
    charges: [],
    totals: {
      taxableTotal: exactField(rupeesToPaise(val.AssVal ?? 0)),
      cgst: exactField(rupeesToPaise(val.CgstVal ?? 0)),
      sgst: exactField(rupeesToPaise(val.SgstVal ?? 0)),
      igst: exactField(rupeesToPaise(val.IgstVal ?? 0)),
      cess: exactField(rupeesToPaise(val.CesVal ?? 0)),
      roundOff: exactField(rupeesToPaise(val.RndOffAmt ?? 0)),
      grandTotal: exactField(rupeesToPaise(val.TotInvVal ?? 0)),
      amountInWords: exactField(rupeesToPaise(val.TotInvVal ?? 0)),
    },
    issues: [],
    status: 'ready_for_review',
  };
}
