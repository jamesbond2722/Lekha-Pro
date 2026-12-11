/**
 * LekhaPro: Phase 4B-2 — Voucher Form to e-Invoice Advisor & Readiness Input Mapper
 * Maps live voucher form state (`VoucherFormReturn`) into:
 *  1. `EinvoiceVoucherFactInput` for `evaluateEinvoiceApplicability`
 *  2. `EinvoicePayloadInput` for `checkEinvoiceReadiness`
 * Rule: Strictly <= 300 lines. Zero silent placeholders.
 */

import type { VoucherFormReturn } from './useVoucherForm';
import type { EinvoiceVoucherFactInput, EinvoiceVoucherSupplyCategory } from '../../../electron/engine/gst/einvoiceApplicabilityAdvisor';
import type { EinvoicePayloadInput, Inv01LineInput, Inv01SupplyType } from '../../../electron/engine/gst/einvoiceTypes';

export function buildVoucherEinvoiceInputs(form: VoucherFormReturn): {
  factInput: EinvoiceVoucherFactInput;
  payloadInput: EinvoicePayloadInput;
} {
  const company = form.activeCompany;
  const party = form.ledgers?.find((l) => l.id === form.partyLedgerId);
  const existing = form.editingVoucherId ? form.vouchers?.find((v) => v.id === form.editingVoucherId) : undefined;

  const partyStateCode = (party?.stateCode || party?.gstin?.slice(0, 2) || '').trim().padStart(2, '0');
  const partyGstin = (party?.gstin || '').trim().toUpperCase();
  const isExport = partyStateCode === '96';
  const isSez = partyStateCode === '97';

  const totalGstPaise = (form.stockEntries || []).reduce(
    (s, se) => s + (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0),
    0
  );
  const totalPaise =
    (form.stockEntries || []).reduce((s, se) => s + (se.totalPaise || 0), 0) + (form.roundOffPaise || 0);

  let supplyCategory: EinvoiceVoucherSupplyCategory = 'B2B';
  if (isExport) {
    supplyCategory = totalGstPaise > 0 ? 'EXPWP' : 'EXPWOP';
  } else if (isSez) {
    supplyCategory = totalGstPaise > 0 ? 'SEZWP' : 'SEZWOP';
  } else if (!partyGstin || partyGstin === 'URP') {
    supplyCategory = 'B2C';
  } else if (
    (form.stockEntries || []).length > 0 &&
    (form.stockEntries || []).every((se) => (se.gstRatePercent || 0) === 0)
  ) {
    supplyCategory = 'EXEMPT_NIL_NONGST';
  }

  const docType =
    form.activeType === 'Credit Note' ? 'CRN' : form.activeType === 'Debit Note' ? 'DBN' : 'INV';

  const items: Inv01LineInput[] = (form.stockEntries || []).map((se, idx) => {
    const qtyMilli = se.qtyMilli ?? Math.round((se.qty || 0) * 1000);
    const taxablePaise = Math.round(se.amountPaise || 0);
    const cgstPaise = Math.round(se.cgstPaise || 0);
    const sgstPaise = Math.round(se.sgstPaise || 0);
    const igstPaise = Math.round(se.igstPaise || 0);
    const totalItemPaise = Math.round(se.totalPaise || taxablePaise + cgstPaise + sgstPaise + igstPaise);
    return {
      slNo: idx + 1,
      productDesc: (se.itemName || '').trim(),
      hsnCode: (se.hsnCode || '').trim(),
      qtyMilli,
      unitCode: (se.unitSymbol || 'NOS').trim().toUpperCase(),
      unitPricePaise: Math.round(se.ratePaise || 0),
      discountPaise: Math.round(se.discountPaise || 0),
      taxablePaise,
      gstRateBp: Math.round((se.gstRatePercent || 0) * 100),
      cgstPaise,
      sgstPaise,
      igstPaise,
      totalItemPaise
    };
  });

  const factInput: EinvoiceVoucherFactInput = {
    voucherType: form.activeType,
    documentType: docType,
    voucherNumber: form.voucherNumber || '',
    voucherDate: form.voucherDate || '',
    asOfDate: form.voucherDate || '',
    isCancelled: Boolean(existing?.isCancelled),
    isRcm: Boolean(form.isReverseCharge),
    supplyCategory,
    recipientGstin: partyGstin || null,
    totalInvoicePaise: totalPaise,
    hasAllItemHsn: items.length > 0 && items.every((i) => i.hsnCode.length >= 4)
  };

  const payloadSupply: Inv01SupplyType =
    supplyCategory === 'B2C' || supplyCategory === 'EXEMPT_NIL_NONGST' ? 'B2B' : supplyCategory;

  const distNum = Number(form.distanceKm || 0);
  const payloadInput: EinvoicePayloadInput = {
    supplyType: payloadSupply,
    reverseCharge: Boolean(form.isReverseCharge),
    docType,
    docNo: form.voucherNumber || '',
    docDate: form.voucherDate || '',
    asOfDate: form.voucherDate || '',
    seller: {
      gstin: company?.gstin || '',
      legalName: company?.name || '',
      tradeName: company?.tradeName || undefined,
      address1: company?.address || '',
      location: company?.city || '',
      pinCode: company?.pinCode || '',
      stateCode: company?.stateCode || '',
      phone: company?.phone || undefined,
      email: company?.email || undefined
    },
    buyer: {
      gstin: isExport ? 'URP' : partyGstin,
      legalName: party?.name || '',
      address1: party?.address || '',
      location: party?.city || '',
      pinCode: isExport ? '999999' : (party?.pinCode || ''),
      stateCode: isExport ? '96' : partyStateCode,
      placeOfSupply: isExport ? '96' : partyStateCode
    },
    items,
    roundOffPaise: Math.round(form.roundOffPaise || 0),
    totalInvoicePaise: Math.round(totalPaise),
    precedingDocs:
      (docType === 'CRN' || docType === 'DBN') && form.referenceNo?.trim()
        ? [{ invoiceNo: form.referenceNo.trim(), invoiceDate: form.voucherDate || '' }]
        : undefined,
    ewayTransport:
      form.transporterId || form.vehicleNumber || form.distanceKm
        ? {
            transporterId: form.transporterId || undefined,
            vehicleNo: form.vehicleNumber || undefined,
            distanceKm: Number.isFinite(distNum) ? distNum : 0
          }
        : undefined
  };

  return { factInput, payloadInput };
}
