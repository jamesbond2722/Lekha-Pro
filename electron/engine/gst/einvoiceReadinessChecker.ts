/**
 * LekhaPro: Phase 4B-1 — Form GST INV-01 (v1.1) Pre-Export Readiness Checker
 * Validates every statutory & schema rule before allowing e-Invoice JSON generation.
 * Rule: Strictly <= 300 lines. Zero placeholders anywhere.
 */

import { validateGstinAndStateMatch, validateIndianPinCode } from '../../../src/shared/pinCodeValidator';
import { DEFAULT_GST_THRESHOLDS } from '../../../src/shared/gstApplicability';
import type {
  EinvoiceFixScreen,
  EinvoicePayloadInput,
  EinvoiceReadinessProblem,
  EinvoiceReadinessResult,
  Inv01DispatchOrShipInput
} from './einvoiceTypes';

const DOC_NO_RE = /^[A-Za-z1-9][A-Za-z0-9/-]{0,15}$/;
const UNIT_RE = /^[A-Z]{3,8}$/;
const HSN_RE = /^[0-9]{4}([0-9]{2})?([0-9]{2})?$/;
const STATE_CODE_RE = /^[0-9]{2}$/;
const BANNED_PLACEHOLDERS = new Set(['9999', 'buyer premises', 'business premises', 'company', 'india', 'na', 'n/a', 'test']);

const isPlaceholderText = (raw?: string | null): boolean => {
  const clean = (raw || '').trim().toLowerCase();
  return clean.length > 0 && BANNED_PLACEHOLDERS.has(clean);
};

const addProblem = (
  list: EinvoiceReadinessProblem[],
  code: string,
  field: string,
  message: string,
  screen: EinvoiceFixScreen,
  label: string
): void => {
  list.push({ code, field, message, fixLink: { screen, label } });
};

function checkSubAddressBlock(
  block: Inv01DispatchOrShipInput,
  prefix: 'Dispatch From' | 'Ship To',
  problems: EinvoiceReadinessProblem[]
): void {
  const slug = prefix.toUpperCase().replace(/\s+/g, '_');
  if (block.name.trim().length < 3 || block.name.trim().length > 100 || isPlaceholderText(block.name)) {
    addProblem(problems, `${slug}_NAME_INVALID`, `${prefix} Name`, `${prefix} name must be 3–100 characters without placeholders.`, 'voucher', 'Edit Dispatch / Shipping Details');
  }
  if (block.address1.trim().length < 3 || block.address1.trim().length > 100 || isPlaceholderText(block.address1)) {
    addProblem(problems, `${slug}_ADDR_INVALID`, `${prefix} Address`, `${prefix} address must be 3–100 characters without placeholders.`, 'voucher', 'Edit Dispatch / Shipping Details');
  }
  if (block.location.trim().length < 3 || block.location.trim().length > 50 || isPlaceholderText(block.location)) {
    addProblem(problems, `${slug}_LOC_INVALID`, `${prefix} City / Location`, `${prefix} city/location must be 3–50 characters.`, 'voucher', 'Edit Dispatch / Shipping Details');
  }
  const pinRes = validateIndianPinCode(block.pinCode, block.stateCode);
  if (!pinRes.valid) {
    addProblem(problems, `${slug}_PIN_INVALID`, `${prefix} PIN Code`, pinRes.error || `${prefix} PIN code must be 6 digits.`, 'voucher', 'Edit Dispatch / Shipping Details');
  }
}

export function checkEinvoiceReadiness(input: EinvoicePayloadInput): EinvoiceReadinessResult {
  const problems: EinvoiceReadinessProblem[] = [];
  const isExport = input.supplyType === 'EXPWP' || input.supplyType === 'EXPWOP';

  if (!DOC_NO_RE.test((input.docNo || '').trim())) {
    addProblem(problems, 'INVOICE_NO_INVALID', 'Document Number', 'Document number must be 1–16 characters (A–Z, 0–9, /, -) and cannot start with 0, /, or -.', 'voucher', 'Fix Invoice Number');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.docDate || '')) {
    addProblem(problems, 'INVOICE_DATE_INVALID', 'Document Date', 'Document date must be a valid YYYY-MM-DD date.', 'voucher', 'Fix Invoice Date');
  } else if (input.asOfDate && /^\d{4}-\d{2}-\d{2}$/.test(input.asOfDate)) {
    if (input.docDate > input.asOfDate) {
      addProblem(problems, 'INVOICE_DATE_FUTURE', 'Document Date', 'Document date cannot be in the future relative to the reporting date.', 'voucher', 'Fix Invoice Date');
    } else if (input.reportingWindowDays && input.reportingWindowDays > 0) {
      const age = Math.floor((new Date(`${input.asOfDate}T00:00:00Z`).getTime() - new Date(`${input.docDate}T00:00:00Z`).getTime()) / 86_400_000);
      if (age > input.reportingWindowDays) {
        addProblem(problems, 'REPORTING_WINDOW_EXPIRED', 'Document Date', `Document is ${age} days old, exceeding the ${input.reportingWindowDays}-day IRP reporting window.`, 'voucher', 'Review Voucher Date');
      }
    }
  }

  const sGstin = (input.seller.gstin || '').trim().toUpperCase();
  const sStcd = (input.seller.stateCode || '').trim().padStart(2, '0');
  const sGstinCheck = validateGstinAndStateMatch(sGstin, sStcd);
  if (!sGstin || !sGstinCheck.valid) {
    addProblem(problems, 'SELLER_GSTIN_OR_STATE_INVALID', 'Company GSTIN / State', sGstinCheck.error || 'Company 15-digit GSTIN is missing or invalid.', 'company_profile', 'Open Company Profile');
  }
  if (!STATE_CODE_RE.test(sStcd) || sStcd === '00' || sStcd === '96') {
    addProblem(problems, 'SELLER_STATE_INVALID', 'Company State Code', 'Company must have a valid 2-digit Indian state code.', 'company_profile', 'Open Company Profile');
  }
  if (input.seller.legalName.trim().length < 3 || input.seller.legalName.trim().length > 100 || isPlaceholderText(input.seller.legalName)) {
    addProblem(problems, 'SELLER_NAME_INVALID', 'Company Legal Name', 'Company legal name must be 3–100 characters without placeholders.', 'company_profile', 'Open Company Profile');
  }
  if (input.seller.address1.trim().length < 3 || input.seller.address1.trim().length > 100 || isPlaceholderText(input.seller.address1)) {
    addProblem(problems, 'SELLER_ADDR_INVALID', 'Company Address', 'Company address must be 3–100 characters without placeholders.', 'company_profile', 'Open Company Profile');
  }
  if (input.seller.location.trim().length < 3 || input.seller.location.trim().length > 50 || isPlaceholderText(input.seller.location)) {
    addProblem(problems, 'SELLER_LOC_INVALID', 'Company City / Location', 'Company city/location must be 3–50 characters.', 'company_profile', 'Open Company Profile');
  }
  const sPinCheck = validateIndianPinCode(input.seller.pinCode, sStcd);
  if (!sPinCheck.valid) {
    addProblem(problems, 'SELLER_PIN_INVALID', 'Company PIN Code', sPinCheck.error || 'Company 6-digit PIN code is missing or invalid.', 'company_profile', 'Open Company Profile');
  }

  const bGstin = (input.buyer.gstin || '').trim().toUpperCase();
  const bStcd = isExport ? '96' : (input.buyer.stateCode || '').trim().padStart(2, '0');
  const pos = isExport ? '96' : (input.buyer.placeOfSupply || bStcd).trim().padStart(2, '0');
  if (!STATE_CODE_RE.test(pos) || pos === '00') {
    addProblem(problems, 'PLACE_OF_SUPPLY_INVALID', 'Place of Supply', 'Valid 2-digit Place of Supply state code is required.', 'voucher', 'Set Place of Supply');
  }
  if (!isExport) {
    const bCheck = validateGstinAndStateMatch(bGstin, bStcd);
    if (!bGstin || bGstin === 'URP' || !bCheck.valid) {
      addProblem(problems, 'BUYER_GSTIN_OR_STATE_INVALID', 'Party GSTIN / State', bCheck.error || `Valid 15-digit recipient GSTIN is mandatory for ${input.supplyType}.`, 'party_master', 'Open Party Ledger');
    }
  }
  if (input.buyer.legalName.trim().length < 3 || input.buyer.legalName.trim().length > 100 || isPlaceholderText(input.buyer.legalName)) {
    addProblem(problems, 'BUYER_NAME_INVALID', 'Party Legal Name', 'Recipient legal name must be 3–100 characters without placeholders.', 'party_master', 'Open Party Ledger');
  }
  if (input.buyer.address1.trim().length < 3 || input.buyer.address1.trim().length > 100 || isPlaceholderText(input.buyer.address1)) {
    addProblem(problems, 'BUYER_ADDR_INVALID', 'Party Address', 'Recipient address must be 3–100 characters without placeholders.', 'party_master', 'Open Party Ledger');
  }
  if (input.buyer.location.trim().length < 3 || input.buyer.location.trim().length > 50 || isPlaceholderText(input.buyer.location)) {
    addProblem(problems, 'BUYER_LOC_INVALID', 'Party City / Location', 'Recipient city/location must be 3–50 characters.', 'party_master', 'Open Party Ledger');
  }
  const bPinCheck = validateIndianPinCode(isExport ? (input.buyer.pinCode || '999999') : input.buyer.pinCode, bStcd);
  if (!bPinCheck.valid) {
    addProblem(problems, 'BUYER_PIN_INVALID', 'Party PIN Code', bPinCheck.error || 'Recipient 6-digit PIN code is missing or invalid.', 'party_master', 'Open Party Ledger');
  }

  if (input.dispatchFrom) checkSubAddressBlock(input.dispatchFrom, 'Dispatch From', problems);
  if (input.shipTo) checkSubAddressBlock(input.shipTo, 'Ship To', problems);
  if ((input.docType === 'CRN' || input.docType === 'DBN') && (!input.precedingDocs || input.precedingDocs.length === 0 || !input.precedingDocs[0].invoiceNo.trim())) {
    addProblem(problems, 'PRECEDING_REF_MISSING', 'Original Invoice Reference', `${input.docType === 'CRN' ? 'Credit Note' : 'Debit Note'} requires the original invoice number and date.`, 'voucher', 'Add Reference Invoice No. & Date');
  }
  if (input.ewayTransport && (!Number.isFinite(input.ewayTransport.distanceKm) || input.ewayTransport.distanceKm <= 0)) {
    addProblem(problems, 'EWAY_DISTANCE_REQUIRED', 'Transport Distance (km)', 'Approximate transport distance (in km) must be entered explicitly (> 0) when attaching E-Way Bill transport details.', 'voucher', 'Enter Transport Distance');
  }

  const hsnThreshold = input.hsn6DigitThresholdPaise ?? DEFAULT_GST_THRESHOLDS.HSN_6_DIGIT_TURNOVER_PAISE;
  const requires6DigitHsn = (input.companyTurnoverPaise || 0) > hsnThreshold;

  if (!input.items || input.items.length === 0) {
    addProblem(problems, 'NO_LINE_ITEMS', 'Line Items', 'At least one invoice line item is required for e-Invoicing.', 'voucher', 'Add Invoice Line Items');
  }

  let sumAssPaise = 0;
  let sumCgstPaise = 0;
  let sumSgstPaise = 0;
  let sumIgstPaise = 0;
  let sumCesPaise = 0;

  for (const line of input.items || []) {
    const hsn = (line.hsnCode || '').trim();
    if (!hsn || isPlaceholderText(hsn) || !HSN_RE.test(hsn)) {
      addProblem(problems, 'HSN_MISSING_OR_INVALID', `Line ${line.slNo} HSN/SAC`, `Line ${line.slNo} (${line.productDesc}): valid numeric 4, 6, or 8-digit HSN/SAC code is required.`, 'stock_item', 'Update Item HSN/SAC');
    } else if (requires6DigitHsn && hsn.length < 6) {
      addProblem(problems, 'HSN_6_DIGIT_REQUIRED', `Line ${line.slNo} HSN/SAC`, `Line ${line.slNo}: 6-digit HSN/SAC is mandatory when aggregate turnover exceeds ₹${(hsnThreshold / 10_000_000).toFixed(0)} Cr (found "${hsn}").`, 'stock_item', 'Update to 6-Digit HSN/SAC');
    }
    if (!UNIT_RE.test((line.unitCode || '').trim().toUpperCase())) {
      addProblem(problems, 'UNIT_CODE_INVALID', `Line ${line.slNo} Unit`, `Line ${line.slNo}: valid 3–8 letter UQC unit code (e.g. NOS, KGS, PCS) is required.`, 'stock_item', 'Fix Item Unit');
    }
    if (line.qtyMilli <= 0 || line.taxablePaise <= 0 || line.totalItemPaise <= 0) {
      addProblem(problems, 'NON_POSITIVE_LINE', `Line ${line.slNo} Qty/Amount`, `Line ${line.slNo}: quantity and taxable/total value must be greater than zero.`, 'voucher', 'Fix Line Quantity / Amount');
    }
    const lineCes = (line.cessPaise || 0) + (line.cessNonAdvlPaise || 0) + (line.stateCessPaise || 0);
    const expectedLineTotal = line.taxablePaise + line.cgstPaise + line.sgstPaise + line.igstPaise + lineCes + (line.otherChargesPaise || 0);
    if (Math.abs(expectedLineTotal - line.totalItemPaise) > 1) {
      addProblem(problems, 'LINE_TOTAL_MISMATCH', `Line ${line.slNo} Total`, `Line ${line.slNo} total does not equal Taxable + Taxes + Other Charges.`, 'voucher', 'Recalculate Line Tax');
    }
    sumAssPaise += line.taxablePaise;
    sumCgstPaise += line.cgstPaise;
    sumSgstPaise += line.sgstPaise;
    sumIgstPaise += line.igstPaise;
    sumCesPaise += lineCes;
  }

  const expectedGrandPaise =
    sumAssPaise + sumCgstPaise + sumSgstPaise + sumIgstPaise + sumCesPaise +
    (input.invoiceOtherChargesPaise || 0) - (input.invoiceDiscountPaise || 0) + (input.roundOffPaise || 0);

  if (Math.abs(expectedGrandPaise - input.totalInvoicePaise) > 1) {
    addProblem(problems, 'INVOICE_TOTALS_MISMATCH', 'Grand Total', `Invoice total (${(input.totalInvoicePaise / 100).toFixed(2)}) does not tie with line taxable + taxes + round-off (${(expectedGrandPaise / 100).toFixed(2)}).`, 'voucher', 'Fix Invoice Totals');
  }

  return { ready: problems.length === 0, problems };
}
