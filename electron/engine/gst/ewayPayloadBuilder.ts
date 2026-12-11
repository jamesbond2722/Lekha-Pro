/**
 * LekhaPro: Phase 7A-2 — NIC Form EWB-01 Part-A JSON Payload Builder
 * Rules:
 *  - Integer paise & qtyMilli inside engine; rupees/units only at JSON serialization.
 *  - Runs `checkEwayReadiness` first; never emits placeholders or silent default distance.
 *  - Formats dates in IST (Asia/Kolkata) as DD/MM/YYYY.
 * Rule: Strictly <= 300 lines.
 */

import { formatEwayDateIst, validateIndianVehicleNumber } from '../../../src/shared/ewayTransportValidator';
import { checkEwayReadiness } from './ewayReadinessChecker';
import type { EwayLineInput, EwayPayloadInput } from './ewayTypes';

const paiseToRupees = (paise: number): number => Number((Math.round(paise || 0) / 100).toFixed(2));
const milliToQty = (milli: number): number => Number((Math.round(milli || 0) / 1000).toFixed(3));
const bpToRate = (bp: number): number => Number((Math.round(bp || 0) / 100).toFixed(2));

function buildEwayItem(line: EwayLineInput) {
  return {
    itemNo: line.itemNo,
    productName: line.productName.trim().slice(0, 100),
    productDesc: (line.productDesc || line.productName).trim().slice(0, 100),
    hsnCode: parseInt(line.hsnCode.trim(), 10),
    quantity: milliToQty(line.qtyMilli),
    qtyUnit: line.qtyUnit.trim().toUpperCase().slice(0, 3),
    taxableAmount: paiseToRupees(line.taxablePaise),
    cgstRate: bpToRate(line.cgstRateBp),
    sgstRate: bpToRate(line.sgstRateBp),
    igstRate: bpToRate(line.igstRateBp),
    cessRate: bpToRate(line.cessRateBp || 0),
    cessNonAdvol: paiseToRupees(line.cessNonAdvolPaise || 0)
  };
}

export function buildEwayPartABill(input: EwayPayloadInput): Record<string, any> {
  const readiness = checkEwayReadiness(input);
  if (!readiness.ready) {
    const detail = readiness.problems.map((p) => `${p.field}: ${p.message}`).join(' | ');
    throw new Error(`E-Way Bill readiness check failed (${readiness.problems.length} issue(s)): ${detail}`);
  }

  const isExport = input.subSupplyType === '3' || input.to.stateCode.trim() === '96';
  const fromStateNum = parseInt(input.from.stateCode.trim(), 10);
  const actFromStateNum = parseInt((input.from.actualStateCode || input.from.stateCode).trim(), 10);
  const toStateNum = isExport ? 96 : parseInt(input.to.stateCode.trim(), 10);
  const actToStateNum = isExport ? 96 : parseInt((input.to.actualStateCode || input.to.stateCode).trim(), 10);

  let totalTaxablePaise = 0;
  const itemList = input.items.map((ln) => {
    totalTaxablePaise += Math.round(ln.taxablePaise || 0);
    return buildEwayItem(ln);
  });

  const tr = input.transport;
  const cleanVeh = tr.vehicleNo?.trim() ? validateIndianVehicleNumber(tr.vehicleNo).normalized : '';
  const transDocDate = tr.transportDocDate?.trim() ? formatEwayDateIst(tr.transportDocDate) : '';

  const bill: Record<string, any> = {
    userGstin: input.userGstin.trim().toUpperCase(),
    supplyType: input.supplyType,
    subSupplyType: Number(input.subSupplyType),
    ...(input.subSupplyType === '8' && input.subSupplyDesc?.trim()
      ? { subSupplyDesc: input.subSupplyDesc.trim().slice(0, 20) }
      : {}),
    docType: input.docType,
    docNo: input.docNo.trim(),
    docDate: formatEwayDateIst(input.docDate),
    fromGstin: (input.from.gstin || 'URP').trim().toUpperCase(),
    fromTrdName: input.from.tradeName.trim().slice(0, 100),
    fromAddr1: input.from.address1.trim().slice(0, 120),
    ...(input.from.address2?.trim() ? { fromAddr2: input.from.address2.trim().slice(0, 120) } : {}),
    fromPlace: input.from.place.trim().slice(0, 50),
    fromPincode: Number(input.from.pinCode.trim()),
    fromStateCode: fromStateNum,
    actFromStateCode: actFromStateNum,
    toGstin: isExport ? 'URP' : (input.to.gstin?.trim().toUpperCase() || 'URP'),
    toTrdName: input.to.tradeName.trim().slice(0, 100),
    toAddr1: input.to.address1.trim().slice(0, 120),
    ...(input.to.address2?.trim() ? { toAddr2: input.to.address2.trim().slice(0, 120) } : {}),
    toPlace: input.to.place.trim().slice(0, 50),
    toPincode: isExport ? 999999 : Number(input.to.pinCode.trim()),
    toStateCode: toStateNum,
    actToStateCode: actToStateNum,
    transactionType: input.transactionType || 1,
    otherValue: paiseToRupees(input.otherValuePaise || 0),
    totalValue: paiseToRupees(totalTaxablePaise),
    cgstValue: paiseToRupees(input.cgstValuePaise || 0),
    sgstValue: paiseToRupees(input.sgstValuePaise || 0),
    igstValue: paiseToRupees(input.igstValuePaise || 0),
    cessValue: paiseToRupees(input.cessValuePaise || 0),
    cessNonAdvolValue: paiseToRupees(input.cessNonAdvolValuePaise || 0),
    totInvValue: paiseToRupees(input.totInvValuePaise),
    transMode: Number(tr.transportMode),
    transDistance: String(Math.round(tr.distanceKm!)),
    ...(tr.transporterName?.trim() ? { transporterName: tr.transporterName.trim().slice(0, 100) } : {}),
    ...(tr.transporterId?.trim() ? { transporterId: tr.transporterId.trim().toUpperCase() } : {}),
    ...(tr.transportDocNo?.trim() ? { transDocNo: tr.transportDocNo.trim().slice(0, 15) } : {}),
    ...(transDocDate ? { transDocDate } : {}),
    ...(cleanVeh ? { vehicleNo: cleanVeh } : {}),
    ...(cleanVeh ? { vehicleType: tr.vehicleType || 'R' } : {}),
    itemList
  };

  return bill;
}

export function buildEwayPartAPayload(input: EwayPayloadInput): Record<string, any> {
  return {
    version: '1.0.1118',
    billLists: [buildEwayPartABill(input)]
  };
}
