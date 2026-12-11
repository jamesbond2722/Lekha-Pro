/**
 * LekhaPro: Phase 4B-1 — Form GST INV-01 (Version 1.1) JSON Payload Builder
 * Rules:
 *  - All calculations in integer paise & thousandths (qtyMilli); divided by 100 / 1000 only at serialization.
 *  - Zero placeholders anywhere: blocks export via `checkEinvoiceReadiness` if any mandatory field is missing.
 * Rule: Strictly <= 300 lines.
 */

import { checkEinvoiceReadiness } from './einvoiceReadinessChecker';
import type { EinvoicePayloadInput, Inv01LineInput } from './einvoiceTypes';

const paiseToRupees = (paise: number): number => Number((Math.round(paise || 0) / 100).toFixed(2));
const milliToQty = (milli: number): number => Number((Math.round(milli || 0) / 1000).toFixed(3));
const bpToRate = (bp: number): number => Number((Math.round(bp || 0) / 100).toFixed(2));

export function isoToIrpDate(iso: string): string {
  const [y, m, d] = (iso || '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
}

function buildLineJson(line: Inv01LineInput) {
  const qty = milliToQty(line.qtyMilli);
  const unitPrice = paiseToRupees(line.unitPricePaise);
  const discount = paiseToRupees(line.discountPaise || 0);
  const assAmt = paiseToRupees(line.taxablePaise);
  const totAmt = Number((assAmt + discount).toFixed(2));
  const isServc = line.isService !== undefined ? (line.isService ? 'Y' : 'N') : line.hsnCode.trim().startsWith('99') ? 'Y' : 'N';

  return {
    SlNo: String(line.slNo),
    PrdDesc: line.productDesc.trim().slice(0, 300),
    IsServc: isServc,
    HsnCd: line.hsnCode.trim(),
    Qty: qty,
    Unit: line.unitCode.trim().toUpperCase(),
    UnitPrice: unitPrice,
    TotAmt: totAmt,
    Discount: discount,
    AssAmt: assAmt,
    GstRt: bpToRate(line.gstRateBp),
    IgstAmt: paiseToRupees(line.igstPaise),
    CgstAmt: paiseToRupees(line.cgstPaise),
    SgstAmt: paiseToRupees(line.sgstPaise),
    CesRt: bpToRate(line.cessRateBp || 0),
    CesAmt: paiseToRupees(line.cessPaise || 0),
    CesNonAdvlAmt: paiseToRupees(line.cessNonAdvlPaise || 0),
    StateCesRt: bpToRate(line.stateCessRateBp || 0),
    StateCesAmt: paiseToRupees(line.stateCessPaise || 0),
    OthChrg: paiseToRupees(line.otherChargesPaise || 0),
    TotItemVal: paiseToRupees(line.totalItemPaise)
  };
}

export function buildEinvoiceInv01Payload(input: EinvoicePayloadInput): Record<string, any> {
  const readiness = checkEinvoiceReadiness(input);
  if (!readiness.ready) {
    const summary = readiness.problems.map((p) => `${p.field}: ${p.message}`).join(' | ');
    throw new Error(`e-Invoice readiness check failed (${readiness.problems.length} issue(s)): ${summary}`);
  }

  const isExport = input.supplyType === 'EXPWP' || input.supplyType === 'EXPWOP';
  const sellerStcd = input.seller.stateCode.trim().padStart(2, '0');
  const buyerStcd = isExport ? '96' : input.buyer.stateCode.trim().padStart(2, '0');
  const buyerPos = isExport ? '96' : (input.buyer.placeOfSupply || buyerStcd).trim().padStart(2, '0');

  let assValPaise = 0;
  let cgstValPaise = 0;
  let sgstValPaise = 0;
  let igstValPaise = 0;
  let cesValPaise = 0;
  let stCesValPaise = 0;

  const itemList = input.items.map((ln) => {
    assValPaise += ln.taxablePaise;
    cgstValPaise += ln.cgstPaise;
    sgstValPaise += ln.sgstPaise;
    igstValPaise += ln.igstPaise;
    cesValPaise += (ln.cessPaise || 0) + (ln.cessNonAdvlPaise || 0);
    stCesValPaise += ln.stateCessPaise || 0;
    return buildLineJson(ln);
  });

  const payload: Record<string, any> = {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: input.supplyType,
      RegRev: input.reverseCharge ? 'Y' : 'N',
      EcmGstin: input.ecommerceGstin?.trim() || null,
      IgstOnIntra: input.igstOnIntra ? 'Y' : 'N'
    },
    DocDtls: {
      Typ: input.docType,
      No: input.docNo.trim(),
      Dt: isoToIrpDate(input.docDate)
    },
    SellerDtls: {
      Gstin: input.seller.gstin!.trim().toUpperCase(),
      LglNm: input.seller.legalName.trim(),
      ...(input.seller.tradeName?.trim() ? { TrdNm: input.seller.tradeName.trim() } : {}),
      Addr1: input.seller.address1.trim(),
      ...(input.seller.address2?.trim() ? { Addr2: input.seller.address2.trim() } : {}),
      Loc: input.seller.location.trim(),
      Pin: Number(input.seller.pinCode.trim()),
      Stcd: sellerStcd,
      ...(input.seller.phone?.trim() ? { Ph: input.seller.phone.trim() } : {}),
      ...(input.seller.email?.trim() ? { Em: input.seller.email.trim() } : {})
    },
    BuyerDtls: {
      Gstin: isExport ? 'URP' : input.buyer.gstin!.trim().toUpperCase(),
      LglNm: input.buyer.legalName.trim(),
      ...(input.buyer.tradeName?.trim() ? { TrdNm: input.buyer.tradeName.trim() } : {}),
      Pos: buyerPos,
      Addr1: input.buyer.address1.trim(),
      ...(input.buyer.address2?.trim() ? { Addr2: input.buyer.address2.trim() } : {}),
      Loc: input.buyer.location.trim(),
      Pin: isExport ? 999999 : Number(input.buyer.pinCode.trim()),
      Stcd: buyerStcd,
      ...(input.buyer.phone?.trim() ? { Ph: input.buyer.phone.trim() } : {}),
      ...(input.buyer.email?.trim() ? { Em: input.buyer.email.trim() } : {})
    },
    ItemList: itemList,
    ValDtls: {
      AssVal: paiseToRupees(assValPaise),
      CgstVal: paiseToRupees(cgstValPaise),
      SgstVal: paiseToRupees(sgstValPaise),
      IgstVal: paiseToRupees(igstValPaise),
      CesVal: paiseToRupees(cesValPaise),
      StCesVal: paiseToRupees(stCesValPaise),
      Discount: paiseToRupees(input.invoiceDiscountPaise || 0),
      OthChrg: paiseToRupees(input.invoiceOtherChargesPaise || 0),
      RndOffAmt: paiseToRupees(input.roundOffPaise || 0),
      TotInvVal: paiseToRupees(input.totalInvoicePaise),
      ...(input.exportDetails?.totalInvoiceForeignCents
        ? { TotInvValFc: paiseToRupees(input.exportDetails.totalInvoiceForeignCents) }
        : {})
    }
  };

  if (input.dispatchFrom) {
    payload.DispDtls = {
      Nm: input.dispatchFrom.name.trim(),
      Addr1: input.dispatchFrom.address1.trim(),
      ...(input.dispatchFrom.address2?.trim() ? { Addr2: input.dispatchFrom.address2.trim() } : {}),
      Loc: input.dispatchFrom.location.trim(),
      Pin: Number(input.dispatchFrom.pinCode.trim()),
      Stcd: input.dispatchFrom.stateCode.trim().padStart(2, '0')
    };
  }

  if (input.shipTo) {
    payload.ShipDtls = {
      LglNm: input.shipTo.name.trim(),
      Addr1: input.shipTo.address1.trim(),
      ...(input.shipTo.address2?.trim() ? { Addr2: input.shipTo.address2.trim() } : {}),
      Loc: input.shipTo.location.trim(),
      Pin: Number(input.shipTo.pinCode.trim()),
      Stcd: input.shipTo.stateCode.trim().padStart(2, '0')
    };
  }

  if (input.precedingDocs && input.precedingDocs.length > 0) {
    payload.RefDtls = {
      PrecDocDtls: input.precedingDocs.map((pd) => ({
        InvNo: pd.invoiceNo.trim(),
        InvDt: isoToIrpDate(pd.invoiceDate)
      }))
    };
  }

  if (isExport && input.exportDetails) {
    payload.ExpDtls = {
      ...(input.exportDetails.shippingBillNo?.trim() ? { ShipBNo: input.exportDetails.shippingBillNo.trim() } : {}),
      ...(input.exportDetails.shippingBillDate?.trim() ? { ShipBDt: isoToIrpDate(input.exportDetails.shippingBillDate) } : {}),
      ...(input.exportDetails.portCode?.trim() ? { Port: input.exportDetails.portCode.trim().toUpperCase() } : {}),
      ...(input.exportDetails.refundClaim ? { RefClm: input.exportDetails.refundClaim } : {}),
      ...(input.exportDetails.foreignCurrency?.trim() ? { ForCur: input.exportDetails.foreignCurrency.trim().toUpperCase() } : {}),
      ...(input.exportDetails.countryCode?.trim() ? { CntCode: input.exportDetails.countryCode.trim().toUpperCase() } : {})
    };
  }

  if (input.paymentDetails) {
    payload.PayDtls = {
      ...(input.paymentDetails.payeeName ? { Nm: input.paymentDetails.payeeName.trim() } : {}),
      ...(input.paymentDetails.accountNo ? { AccDet: input.paymentDetails.accountNo.trim() } : {}),
      ...(input.paymentDetails.mode ? { Mode: input.paymentDetails.mode.trim() } : {}),
      ...(input.paymentDetails.ifsc ? { FinInsBr: input.paymentDetails.ifsc.trim().toUpperCase() } : {}),
      ...(input.paymentDetails.paymentTerms ? { PayTerm: input.paymentDetails.paymentTerms.trim() } : {}),
      ...(input.paymentDetails.creditDays !== undefined ? { CrDay: input.paymentDetails.creditDays } : {})
    };
  }

  if (input.ewayTransport) {
    payload.EwbDtls = {
      ...(input.ewayTransport.transporterId?.trim() ? { TransId: input.ewayTransport.transporterId.trim().toUpperCase() } : {}),
      ...(input.ewayTransport.transporterName?.trim() ? { TransName: input.ewayTransport.transporterName.trim() } : {}),
      ...(input.ewayTransport.transportMode ? { TransMode: input.ewayTransport.transportMode } : {}),
      Distance: Math.round(input.ewayTransport.distanceKm),
      ...(input.ewayTransport.transportDocNo?.trim() ? { TransDocNo: input.ewayTransport.transportDocNo.trim() } : {}),
      ...(input.ewayTransport.transportDocDate?.trim() ? { TransDocDt: isoToIrpDate(input.ewayTransport.transportDocDate) } : {}),
      ...(input.ewayTransport.vehicleNo?.trim() ? { VehNo: input.ewayTransport.vehicleNo.trim().toUpperCase() } : {}),
      ...(input.ewayTransport.vehicleType ? { VehType: input.ewayTransport.vehicleType } : {})
    };
  }

  return payload;
}
