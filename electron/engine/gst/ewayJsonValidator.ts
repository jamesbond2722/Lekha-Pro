/**
 * LekhaPro: Phase 7A-2 — NIC Form EWB-01 JSON Schema Validator
 * Validates single or bulk E-Way Bill JSON before any download is offered.
 * Rule: Strictly <= 300 lines.
 */

import { validateIndianGstin } from '../../../src/shared/gstinValidator';
import { validateIndianVehicleNumber, validateTransporterId } from '../../../src/shared/ewayTransportValidator';

export interface EwayValidationError {
  path: string;
  message: string;
}

export interface EwayValidationResult {
  valid: boolean;
  errors: EwayValidationError[];
}

const DMY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const DOC_TYPES = new Set(['INV', 'BIL', 'BOE', 'CHL', 'CNT', 'OTH']);
const SUPPLY_TYPES = new Set(['O', 'I']);
const TRANS_MODES = new Set([1, 2, 3, 4, '1', '2', '3', '4']);
const TXN_TYPES = new Set([1, 2, 3, 4]);

function isValidStateCode(val: unknown): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= 1 && val <= 99;
}

function isValidPin(val: unknown): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= 100000 && val <= 999999;
}

function validateBillEntry(b: any, idx: number, errors: EwayValidationError[]) {
  const p = `billLists[${idx}]`;
  if (!b || typeof b !== 'object') {
    errors.push({ path: p, message: 'Bill entry must be an object.' });
    return;
  }

  if (!validateIndianGstin(String(b.userGstin || '')).valid) {
    errors.push({ path: `${p}.userGstin`, message: 'Valid 15-character userGstin is required.' });
  }
  if (!SUPPLY_TYPES.has(b.supplyType)) {
    errors.push({ path: `${p}.supplyType`, message: 'supplyType must be "O" (Outward) or "I" (Inward).' });
  }
  const subType = Number(b.subSupplyType);
  if (!Number.isInteger(subType) || subType < 1 || subType > 12) {
    errors.push({ path: `${p}.subSupplyType`, message: 'subSupplyType must be an integer between 1 and 12.' });
  }
  if (!DOC_TYPES.has(b.docType)) {
    errors.push({ path: `${p}.docType`, message: 'docType must be INV, BIL, BOE, CHL, CNT, or OTH.' });
  }
  if (typeof b.docNo !== 'string' || !b.docNo.trim() || b.docNo.length > 16) {
    errors.push({ path: `${p}.docNo`, message: 'docNo must be a non-empty string up to 16 chars.' });
  }
  if (typeof b.docDate !== 'string' || !DMY_RE.test(b.docDate)) {
    errors.push({ path: `${p}.docDate`, message: 'docDate must be in DD/MM/YYYY format.' });
  }

  // From & To blocks
  if (!b.fromGstin || (b.fromGstin !== 'URP' && !validateIndianGstin(String(b.fromGstin)).valid)) {
    errors.push({ path: `${p}.fromGstin`, message: 'fromGstin must be a valid GSTIN or URP.' });
  }
  if (!b.toGstin || (b.toGstin !== 'URP' && !validateIndianGstin(String(b.toGstin)).valid)) {
    errors.push({ path: `${p}.toGstin`, message: 'toGstin must be a valid GSTIN or URP.' });
  }
  for (const k of ['fromTrdName', 'fromAddr1', 'fromPlace', 'toTrdName', 'toAddr1', 'toPlace'] as const) {
    if (typeof b[k] !== 'string' || b[k].trim().length < 2) {
      errors.push({ path: `${p}.${k}`, message: `${k} is required (min 2 chars).` });
    }
  }
  if (!isValidPin(b.fromPincode)) errors.push({ path: `${p}.fromPincode`, message: 'fromPincode must be a 6-digit number.' });
  if (!isValidPin(b.toPincode)) errors.push({ path: `${p}.toPincode`, message: 'toPincode must be a 6-digit number.' });
  if (!isValidStateCode(b.fromStateCode)) errors.push({ path: `${p}.fromStateCode`, message: 'Invalid fromStateCode.' });
  if (!isValidStateCode(b.actFromStateCode)) errors.push({ path: `${p}.actFromStateCode`, message: 'Invalid actFromStateCode.' });
  if (!isValidStateCode(b.toStateCode)) errors.push({ path: `${p}.toStateCode`, message: 'Invalid toStateCode.' });
  if (!isValidStateCode(b.actToStateCode)) errors.push({ path: `${p}.actToStateCode`, message: 'Invalid actToStateCode.' });
  if (!TXN_TYPES.has(Number(b.transactionType))) {
    errors.push({ path: `${p}.transactionType`, message: 'transactionType must be 1, 2, 3, or 4.' });
  }

  // Transport fields
  if (!TRANS_MODES.has(b.transMode)) {
    errors.push({ path: `${p}.transMode`, message: 'transMode must be 1 (Road), 2 (Rail), 3 (Air), or 4 (Ship).' });
  }
  const distNum = Number(b.transDistance);
  if (typeof b.transDistance !== 'string' || !/^\d+$/.test(b.transDistance) || distNum < 1 || distNum > 4000) {
    errors.push({ path: `${p}.transDistance`, message: 'transDistance must be a numeric string between "1" and "4000".' });
  }
  if (b.transporterId && !validateTransporterId(String(b.transporterId)).valid) {
    errors.push({ path: `${p}.transporterId`, message: 'Invalid transporterId format.' });
  }
  if (b.vehicleNo && !validateIndianVehicleNumber(String(b.vehicleNo)).valid) {
    errors.push({ path: `${p}.vehicleNo`, message: 'Invalid vehicleNo format.' });
  }
  if (b.vehicleType && !['R', 'O'].includes(String(b.vehicleType))) {
    errors.push({ path: `${p}.vehicleType`, message: 'vehicleType must be "R" or "O".' });
  }
  if (b.transDocDate && !DMY_RE.test(String(b.transDocDate))) {
    errors.push({ path: `${p}.transDocDate`, message: 'transDocDate must be DD/MM/YYYY.' });
  }

  // Items & Totals
  if (!Array.isArray(b.itemList) || b.itemList.length === 0) {
    errors.push({ path: `${p}.itemList`, message: 'itemList must contain at least one item.' });
    return;
  }
  let sumTaxable = 0;
  b.itemList.forEach((it: any, i: number) => {
    const ip = `${p}.itemList[${i}]`;
    if (typeof it.hsnCode !== 'number' || !Number.isInteger(it.hsnCode) || it.hsnCode < 1000 || it.hsnCode === 9999) {
      errors.push({ path: `${ip}.hsnCode`, message: 'hsnCode must be a valid 4–8 digit integer (no 9999 placeholder).' });
    }
    if (typeof it.quantity !== 'number' || it.quantity <= 0) {
      errors.push({ path: `${ip}.quantity`, message: 'quantity must be > 0.' });
    }
    if (typeof it.qtyUnit !== 'string' || !it.qtyUnit.trim()) {
      errors.push({ path: `${ip}.qtyUnit`, message: 'qtyUnit is required.' });
    }
    if (typeof it.taxableAmount !== 'number' || it.taxableAmount < 0) {
      errors.push({ path: `${ip}.taxableAmount`, message: 'taxableAmount must be >= 0.' });
    } else {
      sumTaxable += it.taxableAmount;
    }
  });

  if (typeof b.totalValue !== 'number' || Math.abs(b.totalValue - sumTaxable) > 1) {
    errors.push({ path: `${p}.totalValue`, message: 'totalValue does not match sum of item taxableAmount.' });
  }
  const calcTot =
    (Number(b.totalValue) || 0) +
    (Number(b.cgstValue) || 0) +
    (Number(b.sgstValue) || 0) +
    (Number(b.igstValue) || 0) +
    (Number(b.cessValue) || 0) +
    (Number(b.cessNonAdvolValue) || 0) +
    (Number(b.otherValue) || 0);
  if (typeof b.totInvValue !== 'number' || Math.abs(b.totInvValue - calcTot) > 1) {
    errors.push({ path: `${p}.totInvValue`, message: 'totInvValue does not tie to totalValue + taxes + otherValue.' });
  }
}

export function validateEwayBillJson(payload: unknown): EwayValidationResult {
  const errors: EwayValidationError[] = [];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: [{ path: '$', message: 'Payload must be a JSON object.' }] };
  }
  const obj = payload as Record<string, any>;
  if (typeof obj.version !== 'string' || !obj.version.trim()) {
    errors.push({ path: 'version', message: 'NIC EWB version string is required (e.g. "1.0.1118").' });
  }
  if (!Array.isArray(obj.billLists) || obj.billLists.length === 0) {
    errors.push({ path: 'billLists', message: 'billLists must be a non-empty array.' });
  } else {
    obj.billLists.forEach((b, idx) => validateBillEntry(b, idx, errors));
  }
  return { valid: errors.length === 0, errors };
}
