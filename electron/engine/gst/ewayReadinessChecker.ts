/**
 * LekhaPro: Phase 7A-2 — E-Way Bill Part-A & Transport Readiness Checker
 * Checks all NIC Form EWB-01 prerequisites before export and returns
 * plain-English issues with fix-it links. Zero silent defaults or placeholders.
 * Rule: Strictly <= 300 lines.
 */

import { validateIndianGstin } from '../../../src/shared/gstinValidator';
import { validateIndianPinCode, validateGstinAndStateMatch } from '../../../src/shared/pinCodeValidator';
import {
  validateEwayDistanceKm,
  validateIndianVehicleNumber,
  validateTransporterId,
  formatEwayDateIst
} from '../../../src/shared/ewayTransportValidator';
import type { EwayFixScreen, EwayPayloadInput, EwayReadinessProblem, EwayReadinessResult } from './ewayTypes';

const DOC_NO_RE = /^[A-Za-z0-9\/-]{1,16}$/;

function pushProblem(
  problems: EwayReadinessProblem[],
  code: string,
  field: string,
  message: string,
  screen: EwayFixScreen,
  label: string
) {
  problems.push({ code, field, message, fixLink: { screen, label } });
}

export function checkEwayReadiness(input: EwayPayloadInput): EwayReadinessResult {
  const problems: EwayReadinessProblem[] = [];

  if (input.isCancelled) {
    pushProblem(
      problems,
      'EWB_CANCELLED_VOUCHER',
      'voucher',
      'Cancelled vouchers cannot generate an E-Way Bill.',
      'voucher',
      'Open Voucher'
    );
    return { ready: false, problems };
  }

  // 1. User / Supplier GSTIN & From Block
  const userGstinCheck = validateIndianGstin(input.userGstin || '');
  if (!userGstinCheck.valid) {
    pushProblem(problems, 'EWB_USER_GSTIN', 'userGstin', `Company GSTIN invalid: ${userGstinCheck.error}`, 'company_profile', 'Fix Company GSTIN');
  }

  const fromState = (input.from.stateCode || '').trim().padStart(2, '0');
  const fromGstin = (input.from.gstin || '').trim().toUpperCase();
  if (fromGstin && fromGstin !== 'URP') {
    const fg = validateGstinAndStateMatch(fromGstin, fromState);
    if (!fg.valid) {
      pushProblem(problems, 'EWB_FROM_GSTIN', 'fromGstin', fg.error || 'Dispatch GSTIN invalid.', 'company_profile', 'Fix Company Profile');
    }
  } else if (!fromGstin) {
    pushProblem(problems, 'EWB_FROM_GSTIN_MISSING', 'fromGstin', 'Dispatch/Supplier GSTIN is required.', 'company_profile', 'Fix Company Profile');
  }
  if ((input.from.address1 || '').trim().length < 3) {
    pushProblem(problems, 'EWB_FROM_ADDR', 'fromAddr1', 'Dispatch address must be at least 3 characters.', 'company_profile', 'Fix Company Address');
  }
  if ((input.from.place || '').trim().length < 2) {
    pushProblem(problems, 'EWB_FROM_PLACE', 'fromPlace', 'Dispatch city/place is required.', 'company_profile', 'Fix Company City');
  }
  const fromPin = validateIndianPinCode(input.from.pinCode || '', fromState);
  if (!fromPin.valid) {
    pushProblem(problems, 'EWB_FROM_PIN', 'fromPincode', fromPin.error || 'Invalid dispatch 6-digit PIN.', 'company_profile', 'Fix Company PIN');
  }

  // 2. Recipient / To Block
  const isExport = input.subSupplyType === '3' || (input.to.stateCode || '').trim() === '96';
  const toState = isExport ? '96' : (input.to.stateCode || '').trim().padStart(2, '0');
  const toGstin = isExport ? 'URP' : (input.to.gstin || '').trim().toUpperCase();
  if (!isExport && toGstin && toGstin !== 'URP') {
    const tg = validateGstinAndStateMatch(toGstin, toState);
    if (!tg.valid) {
      pushProblem(problems, 'EWB_TO_GSTIN', 'toGstin', tg.error || 'Recipient GSTIN invalid.', 'party_master', 'Fix Party GSTIN');
    }
  }
  if ((input.to.tradeName || '').trim().length < 2) {
    pushProblem(problems, 'EWB_TO_NAME', 'toTrdName', 'Recipient/Party name is required.', 'party_master', 'Fix Party Master');
  }
  if ((input.to.address1 || '').trim().length < 3) {
    pushProblem(problems, 'EWB_TO_ADDR', 'toAddr1', 'Recipient address must be at least 3 characters.', 'party_master', 'Fix Party Address');
  }
  if ((input.to.place || '').trim().length < 2) {
    pushProblem(problems, 'EWB_TO_PLACE', 'toPlace', 'Recipient city/place is required.', 'party_master', 'Fix Party City');
  }
  const toPin = validateIndianPinCode(isExport ? '999999' : (input.to.pinCode || ''), toState);
  if (!toPin.valid) {
    pushProblem(problems, 'EWB_TO_PIN', 'toPincode', toPin.error || 'Invalid recipient 6-digit PIN.', 'party_master', 'Fix Party PIN');
  }

  // 3. Document Details
  const docNo = (input.docNo || '').trim();
  if (!docNo || !DOC_NO_RE.test(docNo)) {
    pushProblem(problems, 'EWB_DOC_NO', 'docNo', 'Document number must be 1–16 characters (letters, digits, / or -).', 'voucher', 'Fix Document No');
  }
  if (!formatEwayDateIst(input.docDate)) {
    pushProblem(problems, 'EWB_DOC_DATE', 'docDate', 'Document date is missing or invalid.', 'voucher', 'Fix Voucher Date');
  }
  if (input.subSupplyType === '8' && !(input.subSupplyDesc || '').trim()) {
    pushProblem(problems, 'EWB_SUB_DESC', 'subSupplyDesc', 'Sub-supply description is required when sub-supply type is Others (8).', 'transport_details', 'Add Sub-Supply Description');
  }

  // 4. Items & Totals Tie-Out
  if (!input.items || input.items.length === 0) {
    pushProblem(problems, 'EWB_NO_ITEMS', 'itemList', 'At least one goods item line is required for an E-Way Bill.', 'voucher', 'Add Stock Items');
  }
  let sumTaxablePaise = 0;
  for (const item of input.items || []) {
    const hsn = (item.hsnCode || '').trim();
    if (!/^[0-9]{4,8}$/.test(hsn) || hsn === '9999') {
      pushProblem(problems, 'EWB_ITEM_HSN', `itemList[${item.itemNo}].hsnCode`, `Item #${item.itemNo} needs a valid 4–8 digit HSN code (no 9999 placeholder).`, 'stock_item', 'Fix Item HSN');
    }
    if (!Number.isInteger(item.qtyMilli) || item.qtyMilli <= 0) {
      pushProblem(problems, 'EWB_ITEM_QTY', `itemList[${item.itemNo}].quantity`, `Item #${item.itemNo} must have a positive quantity.`, 'voucher', 'Fix Item Quantity');
    }
    if (!(item.qtyUnit || '').trim()) {
      pushProblem(problems, 'EWB_ITEM_UNIT', `itemList[${item.itemNo}].qtyUnit`, `Item #${item.itemNo} is missing a unit code.`, 'stock_item', 'Fix Item Unit');
    }
    if (item.taxablePaise < 0) {
      pushProblem(problems, 'EWB_ITEM_VAL', `itemList[${item.itemNo}].taxableAmount`, `Item #${item.itemNo} taxable amount cannot be negative.`, 'voucher', 'Fix Item Value');
    }
    sumTaxablePaise += Math.round(item.taxablePaise || 0);
  }

  const expectedTotPaise =
    sumTaxablePaise +
    Math.round(input.cgstValuePaise || 0) +
    Math.round(input.sgstValuePaise || 0) +
    Math.round(input.igstValuePaise || 0) +
    Math.round(input.cessValuePaise || 0) +
    Math.round(input.cessNonAdvolValuePaise || 0) +
    Math.round(input.otherValuePaise || 0);
  if (Math.abs(expectedTotPaise - Math.round(input.totInvValuePaise || 0)) > 100) {
    pushProblem(
      problems,
      'EWB_TOTALS_MISMATCH',
      'totInvValue',
      `Invoice total (₹${(input.totInvValuePaise / 100).toFixed(2)}) does not match taxable + tax + other value (₹${(expectedTotPaise / 100).toFixed(2)}).`,
      'voucher',
      'Check Voucher Totals'
    );
  }

  // 5. Transport Details (NO silent default distance)
  const tr = input.transport || {};
  const distCheck = validateEwayDistanceKm(tr.distanceKm);
  if (!distCheck.valid) {
    pushProblem(problems, 'EWB_DISTANCE', 'transDistance', distCheck.error!, 'transport_details', 'Enter Distance (km)');
  }
  const mode = (tr.transportMode || '').trim();
  if (!['1', '2', '3', '4'].includes(mode)) {
    pushProblem(problems, 'EWB_TRANS_MODE', 'transMode', 'Select a valid transport mode (1=Road, 2=Rail, 3=Air, 4=Ship).', 'transport_details', 'Select Transport Mode');
  }
  const hasTransId = Boolean((tr.transporterId || '').trim());
  if (hasTransId) {
    const tidCheck = validateTransporterId(tr.transporterId || '');
    if (!tidCheck.valid) {
      pushProblem(problems, 'EWB_TRANS_ID', 'transporterId', tidCheck.error!, 'transport_details', 'Fix Transporter ID');
    }
  }
  const hasVeh = Boolean((tr.vehicleNo || '').trim());
  if (hasVeh) {
    const vCheck = validateIndianVehicleNumber(tr.vehicleNo || '');
    if (!vCheck.valid) {
      pushProblem(problems, 'EWB_VEHICLE_NO', 'vehicleNo', vCheck.error!, 'transport_details', 'Fix Vehicle Number');
    }
    if (tr.vehicleType && !['R', 'O'].includes(tr.vehicleType)) {
      pushProblem(problems, 'EWB_VEHICLE_TYPE', 'vehicleType', 'Vehicle type must be R (Regular) or O (Over-Dimensional Cargo).', 'transport_details', 'Fix Vehicle Type');
    }
  }
  if (mode === '1' && !hasVeh && !hasTransId) {
    pushProblem(
      problems,
      'EWB_ROAD_PART_B_OR_TRANS',
      'vehicleNo',
      'For Road transport, enter either a valid Vehicle Number or a 15-character Transporter ID.',
      'transport_details',
      'Enter Vehicle or Transporter ID'
    );
  }
  if (['2', '3', '4'].includes(mode)) {
    if (!(tr.transportDocNo || '').trim()) {
      pushProblem(problems, 'EWB_TRANS_DOC_NO', 'transDocNo', 'Transport document number (RR/Airway/BL No) is required for Rail, Air, or Ship.', 'transport_details', 'Enter Transport Doc No');
    }
    if (!formatEwayDateIst(tr.transportDocDate || '')) {
      pushProblem(problems, 'EWB_TRANS_DOC_DATE', 'transDocDate', 'Transport document date is required for Rail, Air, or Ship.', 'transport_details', 'Enter Transport Doc Date');
    }
  }

  return { ready: problems.length === 0, problems };
}
