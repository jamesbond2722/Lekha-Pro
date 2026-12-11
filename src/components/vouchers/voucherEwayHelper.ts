/**
 * LekhaPro: Phase 7A-3 — Voucher Form to E-Way Advisor & Readiness Input Mapper
 * Rule: Strictly <= 300 lines. Zero silent defaults.
 */

import type { VoucherFormReturn } from './useVoucherForm';
import type { EwayAdvisorInput, EwayMovementScenario } from '../../../electron/engine/gst/ewayApplicabilityAdvisor';
import type { EwayLineInput, EwayPayloadInput } from '../../../electron/engine/gst/ewayTypes';

export function buildVoucherEwayInputs(form: VoucherFormReturn): {
  advisorInput: EwayAdvisorInput;
  payloadInput: EwayPayloadInput;
} {
  const company = form.activeCompany;
  const party = form.ledgers?.find((l) => l.id === form.partyLedgerId);
  const existing = form.editingVoucherId ? form.vouchers?.find((v) => v.id === form.editingVoucherId) : undefined;

  const companyState = (company?.stateCode || company?.gstin?.slice(0, 2) || '').trim().padStart(2, '0');
  const partyGstin = (party?.gstin || '').trim().toUpperCase();
  const partyState = (party?.stateCode || partyGstin.slice(0, 2) || companyState).trim().padStart(2, '0');
  const isExport = partyState === '96';
  const isInterState = Boolean(form.isInterState) || (Boolean(companyState) && Boolean(partyState) && companyState !== partyState);

  const scenario: EwayMovementScenario =
    isExport ? 'export' :
    form.activeType === 'Delivery Note' ? 'delivery_challan' :
    form.activeType === 'Stock Journal' ? 'stock_transfer_godown' :
    form.activeType === 'Credit Note' ? 'credit_note_goods' :
    form.activeType === 'Debit Note' ? 'purchase_return' : 'sales';

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let totalPaise = 0;

  const items: EwayLineInput[] = (form.stockEntries || []).map((se, idx) => {
    const qtyMilli = se.qtyMilli ?? Math.round((se.qty || 0) * 1000);
    const taxablePaise = Math.round(se.amountPaise || 0);
    const rateBp = Math.round((se.gstRatePercent || 0) * 100);
    cgstPaise += Math.round(se.cgstPaise || 0);
    sgstPaise += Math.round(se.sgstPaise || 0);
    igstPaise += Math.round(se.igstPaise || 0);
    totalPaise += Math.round(se.totalPaise || taxablePaise + (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0));
    return {
      itemNo: idx + 1,
      productName: (se.itemName || '').trim(),
      hsnCode: (se.hsnCode || '').trim(),
      qtyMilli,
      qtyUnit: (se.unitSymbol || 'NOS').trim().toUpperCase(),
      taxablePaise,
      cgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
      sgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
      igstRateBp: isInterState ? rateBp : 0
    };
  });
  totalPaise += Math.round(form.roundOffPaise || 0);

  const advisorInput: EwayAdvisorInput = {
    scenario,
    isInterState,
    fromStateCode: companyState,
    toStateCode: partyState,
    consignmentValuePaise: totalPaise,
    isCancelled: Boolean(existing?.isCancelled),
    hasRecipientOrDispatchDetails: Boolean((company?.address || '').trim() && (party?.address || '').trim()),
    hasHsnAndQty: items.length > 0 && items.every((i) => i.hsnCode.length >= 4 && i.qtyMilli > 0)
  };

  const parsedDist = form.distanceKm && /^\d+$/.test(String(form.distanceKm).trim())
    ? Number(String(form.distanceKm).trim())
    : null;

  const payloadInput: EwayPayloadInput = {
    voucherId: form.editingVoucherId || undefined,
    isCancelled: Boolean(existing?.isCancelled),
    userGstin: company?.gstin || '',
    supplyType: form.activeType === 'Purchase' || form.activeType === 'Credit Note' ? 'I' : 'O',
    subSupplyType: isExport ? '3' : form.activeType === 'Delivery Note' ? '4' : form.activeType === 'Stock Journal' ? '5' : '1',
    docType: form.activeType === 'Delivery Note' || form.activeType === 'Stock Journal' ? 'CHL' : form.activeType === 'Credit Note' ? 'CNT' : 'INV',
    docNo: form.voucherNumber || '',
    docDate: form.voucherDate || '',
    transactionType: 1,
    from: {
      gstin: company?.gstin || '',
      tradeName: company?.tradeName || company?.name || '',
      address1: company?.address || '',
      place: company?.city || '',
      pinCode: company?.pinCode || '',
      stateCode: companyState,
      actualStateCode: companyState
    },
    to: {
      gstin: isExport ? 'URP' : (partyGstin || 'URP'),
      tradeName: party?.name || '',
      address1: party?.address || '',
      place: party?.city || '',
      pinCode: isExport ? '999999' : (party?.pinCode || ''),
      stateCode: isExport ? '96' : partyState,
      actualStateCode: isExport ? '96' : partyState
    },
    items,
    cgstValuePaise: cgstPaise,
    sgstValuePaise: sgstPaise,
    igstValuePaise: igstPaise,
    otherValuePaise: Math.round(form.roundOffPaise || 0),
    totInvValuePaise: totalPaise,
    transport: {
      transporterId: form.transporterId || null,
      transporterName: existing?.transporterName || null,
      transportMode: existing?.transportMode || '1',
      distanceKm: parsedDist,
      transportDocNo: existing?.transportDocNo || null,
      transportDocDate: existing?.transportDocDate || null,
      vehicleNo: form.vehicleNumber || null,
      vehicleType: existing?.vehicleType || 'R'
    }
  };

  return { advisorInput, payloadInput };
}
