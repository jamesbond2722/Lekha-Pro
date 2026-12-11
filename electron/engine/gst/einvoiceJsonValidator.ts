/**
 * LekhaPro: Phase 4B-2 — Form GST INV-01 (Version 1.1) JSON Schema Validator
 * Validates generated or imported e-Invoice JSON against the verified NIC/GSTN
 * Form GST INV-01 v1.1 specification (docs/EINVOICE_RULES.md) and canonical sample.
 * Invalid JSON is never offered for download.
 * Rule: Strictly <= 300 lines.
 */

import { validateIndianGstin } from '../../../src/shared/gstinValidator';

export interface Inv01ValidationError {
  path: string;
  message: string;
}

export interface Inv01ValidationResult {
  valid: boolean;
  errors: Inv01ValidationError[];
}

const VALID_SUP_TYPES = new Set(['B2B', 'SEZWP', 'SEZWOP', 'EXPWP', 'EXPWOP', 'DEXP']);
const VALID_DOC_TYPES = new Set(['INV', 'CRN', 'DBN']);
const VALID_YN = new Set(['Y', 'N']);
const DOC_NO_RE = /^[A-Za-z1-9][A-Za-z0-9/-]{0,15}$/;
const IRP_DATE_RE = /^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/;
const STCD_RE = /^[0-9]{2}$/;
const HSN_RE = /^[0-9]{4}([0-9]{2})?([0-9]{2})?$/;
const UNIT_RE = /^[A-Z]{3,8}$/;

const isPlainObj = (v: unknown): v is Record<string, any> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isFiniteNum = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v);

function checkPartyBlock(
  block: unknown,
  blockPath: 'SellerDtls' | 'BuyerDtls',
  isExportBuyer: boolean,
  errors: Inv01ValidationError[]
): void {
  if (!isPlainObj(block)) {
    errors.push({ path: blockPath, message: `${blockPath} must be an object.` });
    return;
  }

  if (typeof block.Gstin !== 'string' || !block.Gstin.trim()) {
    errors.push({ path: `${blockPath}.Gstin`, message: 'GSTIN must be a non-empty string.' });
  } else if (isExportBuyer) {
    if (block.Gstin !== 'URP') {
      errors.push({ path: `${blockPath}.Gstin`, message: 'Export BuyerDtls.Gstin must be "URP".' });
    }
  } else {
    const gRes = validateIndianGstin(block.Gstin);
    if (!gRes.valid) {
      errors.push({ path: `${blockPath}.Gstin`, message: gRes.error || 'Invalid 15-digit GSTIN.' });
    }
  }

  if (typeof block.LglNm !== 'string' || block.LglNm.trim().length < 3 || block.LglNm.trim().length > 100) {
    errors.push({ path: `${blockPath}.LglNm`, message: 'LglNm must be a string of 3 to 100 characters.' });
  }
  if (block.TrdNm !== undefined && block.TrdNm !== null) {
    if (typeof block.TrdNm !== 'string' || block.TrdNm.trim().length < 3 || block.TrdNm.trim().length > 100) {
      errors.push({ path: `${blockPath}.TrdNm`, message: 'TrdNm must be 3 to 100 characters when provided.' });
    }
  }
  if (typeof block.Addr1 !== 'string' || block.Addr1.trim().length < 3 || block.Addr1.trim().length > 100) {
    errors.push({ path: `${blockPath}.Addr1`, message: 'Addr1 must be a string of 3 to 100 characters.' });
  }
  if (typeof block.Loc !== 'string' || block.Loc.trim().length < 3 || block.Loc.trim().length > 50) {
    errors.push({ path: `${blockPath}.Loc`, message: 'Loc must be a string of 3 to 50 characters.' });
  }

  if (typeof block.Pin !== 'number' || !Number.isInteger(block.Pin)) {
    errors.push({ path: `${blockPath}.Pin`, message: 'Pin must be a 6-digit integer (number, not string).' });
  } else if (isExportBuyer) {
    if (block.Pin !== 999999) {
      errors.push({ path: `${blockPath}.Pin`, message: 'Export BuyerDtls.Pin must be 999999.' });
    }
  } else if (block.Pin < 110001 || block.Pin > 999998) {
    errors.push({ path: `${blockPath}.Pin`, message: 'Pin must be an integer between 110001 and 999998.' });
  }

  if (typeof block.Stcd !== 'string' || !STCD_RE.test(block.Stcd) || block.Stcd === '00') {
    errors.push({ path: `${blockPath}.Stcd`, message: 'Stcd must be a valid 2-digit state code string.' });
  } else if (!isExportBuyer && typeof block.Gstin === 'string' && block.Gstin.length === 15 && block.Gstin.slice(0, 2) !== block.Stcd) {
    errors.push({ path: `${blockPath}.Stcd`, message: `Stcd (${block.Stcd}) must match GSTIN prefix (${block.Gstin.slice(0, 2)}).` });
  }

  if (blockPath === 'BuyerDtls') {
    if (typeof block.Pos !== 'string' || !STCD_RE.test(block.Pos) || block.Pos === '00') {
      errors.push({ path: 'BuyerDtls.Pos', message: 'BuyerDtls.Pos must be a valid 2-digit state code string.' });
    } else if (isExportBuyer && block.Pos !== '96') {
      errors.push({ path: 'BuyerDtls.Pos', message: 'Export BuyerDtls.Pos must be "96".' });
    }
  }
}

export function validateEinvoiceInv01Json(payload: unknown): Inv01ValidationResult {
  const errors: Inv01ValidationError[] = [];
  if (!isPlainObj(payload)) {
    return { valid: false, errors: [{ path: '$', message: 'e-Invoice payload must be a JSON object.' }] };
  }

  if (payload.Version !== '1.1') {
    errors.push({ path: 'Version', message: `Version must be "1.1" (got ${JSON.stringify(payload.Version)}).` });
  }

  const tran = payload.TranDtls;
  const supTyp = isPlainObj(tran) ? tran.SupTyp : '';
  if (!isPlainObj(tran)) {
    errors.push({ path: 'TranDtls', message: 'TranDtls object is required.' });
  } else {
    if (tran.TaxSch !== 'GST') errors.push({ path: 'TranDtls.TaxSch', message: 'TaxSch must be "GST".' });
    if (typeof tran.SupTyp !== 'string' || !VALID_SUP_TYPES.has(tran.SupTyp)) {
      errors.push({ path: 'TranDtls.SupTyp', message: `SupTyp must be one of B2B, SEZWP, SEZWOP, EXPWP, EXPWOP, DEXP.` });
    }
    if (typeof tran.RegRev !== 'string' || !VALID_YN.has(tran.RegRev)) {
      errors.push({ path: 'TranDtls.RegRev', message: 'RegRev must be "Y" or "N".' });
    }
    if (tran.IgstOnIntra !== undefined && tran.IgstOnIntra !== null && !VALID_YN.has(String(tran.IgstOnIntra))) {
      errors.push({ path: 'TranDtls.IgstOnIntra', message: 'IgstOnIntra must be "Y" or "N" when provided.' });
    }
  }

  const doc = payload.DocDtls;
  if (!isPlainObj(doc)) {
    errors.push({ path: 'DocDtls', message: 'DocDtls object is required.' });
  } else {
    if (typeof doc.Typ !== 'string' || !VALID_DOC_TYPES.has(doc.Typ)) {
      errors.push({ path: 'DocDtls.Typ', message: 'DocDtls.Typ must be "INV", "CRN", or "DBN".' });
    }
    if (typeof doc.No !== 'string' || !DOC_NO_RE.test(doc.No)) {
      errors.push({ path: 'DocDtls.No', message: 'DocDtls.No must be 1–16 chars (A–Z, 0–9, /, -) and not start with 0, /, or -.' });
    }
    if (typeof doc.Dt !== 'string' || !IRP_DATE_RE.test(doc.Dt)) {
      errors.push({ path: 'DocDtls.Dt', message: 'DocDtls.Dt must be a valid "DD/MM/YYYY" date string.' });
    }
  }

  const isExport = supTyp === 'EXPWP' || supTyp === 'EXPWOP';
  checkPartyBlock(payload.SellerDtls, 'SellerDtls', false, errors);
  checkPartyBlock(payload.BuyerDtls, 'BuyerDtls', isExport, errors);

  const items = payload.ItemList;
  let itemsAssSum = 0;
  if (!Array.isArray(items) || items.length === 0 || items.length > 1000) {
    errors.push({ path: 'ItemList', message: 'ItemList must be an array with 1 to 1000 items.' });
  } else {
    items.forEach((it, idx) => {
      const p = `ItemList[${idx}]`;
      if (!isPlainObj(it)) {
        errors.push({ path: p, message: 'Line item must be an object.' });
        return;
      }
      if (typeof it.SlNo !== 'string' || !it.SlNo.trim()) errors.push({ path: `${p}.SlNo`, message: 'SlNo must be a non-empty string.' });
      if (typeof it.PrdDesc !== 'string' || it.PrdDesc.trim().length < 3 || it.PrdDesc.trim().length > 300) {
        errors.push({ path: `${p}.PrdDesc`, message: 'PrdDesc must be 3 to 300 characters.' });
      }
      if (!VALID_YN.has(String(it.IsServc))) errors.push({ path: `${p}.IsServc`, message: 'IsServc must be "Y" or "N".' });
      if (typeof it.HsnCd !== 'string' || !HSN_RE.test(it.HsnCd)) errors.push({ path: `${p}.HsnCd`, message: 'HsnCd must be a 4, 6, or 8-digit numeric string.' });
      if (!isFiniteNum(it.Qty) || it.Qty <= 0) errors.push({ path: `${p}.Qty`, message: 'Qty must be a number > 0.' });
      if (typeof it.Unit !== 'string' || !UNIT_RE.test(it.Unit)) errors.push({ path: `${p}.Unit`, message: 'Unit must be a 3 to 8 letter UQC code.' });
      if (!isFiniteNum(it.UnitPrice) || it.UnitPrice < 0) errors.push({ path: `${p}.UnitPrice`, message: 'UnitPrice must be a number >= 0.' });
      if (!isFiniteNum(it.TotAmt) || it.TotAmt < 0) errors.push({ path: `${p}.TotAmt`, message: 'TotAmt must be a number >= 0.' });
      if (!isFiniteNum(it.AssAmt) || it.AssAmt <= 0) errors.push({ path: `${p}.AssAmt`, message: 'AssAmt must be a number > 0.' });
      if (!isFiniteNum(it.GstRt) || it.GstRt < 0 || it.GstRt > 100) errors.push({ path: `${p}.GstRt`, message: 'GstRt must be a number between 0 and 100.' });
      for (const k of ['IgstAmt', 'CgstAmt', 'SgstAmt'] as const) {
        if (!isFiniteNum(it[k]) || it[k] < 0) errors.push({ path: `${p}.${k}`, message: `${k} must be a number >= 0.` });
      }
      if (!isFiniteNum(it.TotItemVal) || it.TotItemVal <= 0) errors.push({ path: `${p}.TotItemVal`, message: 'TotItemVal must be a number > 0.' });
      if (isFiniteNum(it.AssAmt)) itemsAssSum += it.AssAmt;
    });
  }

  const val = payload.ValDtls;
  if (!isPlainObj(val)) {
    errors.push({ path: 'ValDtls', message: 'ValDtls object is required.' });
  } else {
    for (const k of ['AssVal', 'CgstVal', 'SgstVal', 'IgstVal', 'TotInvVal'] as const) {
      if (!isFiniteNum(val[k])) errors.push({ path: `ValDtls.${k}`, message: `ValDtls.${k} must be a finite number.` });
    }
    if (isFiniteNum(val.AssVal) && Array.isArray(items) && items.length > 0 && Math.abs(itemsAssSum - val.AssVal) > 0.05) {
      errors.push({ path: 'ValDtls.AssVal', message: `ValDtls.AssVal (${val.AssVal}) does not match sum of ItemList.AssAmt (${itemsAssSum.toFixed(2)}).` });
    }
    if (isFiniteNum(val.AssVal) && isFiniteNum(val.CgstVal) && isFiniteNum(val.SgstVal) && isFiniteNum(val.IgstVal) && isFiniteNum(val.TotInvVal)) {
      const expectedTot =
        val.AssVal +
        val.CgstVal +
        val.SgstVal +
        val.IgstVal +
        (isFiniteNum(val.CesVal) ? val.CesVal : 0) +
        (isFiniteNum(val.StCesVal) ? val.StCesVal : 0) +
        (isFiniteNum(val.OthChrg) ? val.OthChrg : 0) -
        (isFiniteNum(val.Discount) ? val.Discount : 0) +
        (isFiniteNum(val.RndOffAmt) ? val.RndOffAmt : 0);
      if (Math.abs(expectedTot - val.TotInvVal) > 0.05) {
        errors.push({ path: 'ValDtls.TotInvVal', message: `ValDtls.TotInvVal (${val.TotInvVal}) does not tie with tax and round-off sum (${expectedTot.toFixed(2)}).` });
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
