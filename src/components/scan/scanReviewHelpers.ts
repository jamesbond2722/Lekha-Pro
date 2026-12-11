import type { CompanyContext, Issue, ScanInvoice } from '../../../scan-engine/src/core/types';
import { runAllChecks } from '../../../scan-engine/src/verify/checks';
import { finalStatus } from '../../../scan-engine/src/verify/score';
import { matchSupplier } from '../../../scan-engine/src/match/supplier';
import { matchItem } from '../../../scan-engine/src/match/items';
import { findDuplicate } from '../../../scan-engine/src/match/duplicates';
import { buildPurchaseDraft } from '../../../scan-engine/src/draft/purchaseDraft';
import { checkPeriod } from '../../../scan-engine/src/draft/periodRules';
import { collectBlockers } from '../../../scan-engine/src/draft/blockers';
import { buildReviewModel, type ReviewModel } from '../../../scan-engine/src/review/reviewModel';
import { parseQty, rupeesToPaise } from '../../utils/formatters';

export type EditableHeaderField = 'supplierName' | 'supplierGstin' | 'invoiceNo' | 'invoiceDate' | 'placeOfSupply';
export type EditableTotalField = 'taxableTotal' | 'cgst' | 'sgst' | 'igst' | 'roundOff' | 'grandTotal';

export function parseDisplayDateToIso(raw: string): string {
  const trimmed = raw.trim();
  const dmy = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return trimmed;
}

export function isoToDmyInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}

export function updateInvoiceHeader(invoice: ScanInvoice, field: EditableHeaderField, rawValue: string): ScanInvoice {
  const next: ScanInvoice = JSON.parse(JSON.stringify(invoice));
  const val = rawValue.trim();
  if (field === 'supplierName') {
    next.supplier.name = { value: val || null, confidence: 1, status: val ? 'ok' : 'missing', raw: rawValue };
  } else if (field === 'supplierGstin') {
    const gstin = val.toUpperCase();
    next.supplier.gstin = { value: gstin || null, confidence: 1, status: gstin ? 'ok' : 'missing', raw: rawValue };
    if (gstin.length >= 2) {
      next.supplier.stateCode = { value: gstin.slice(0, 2), confidence: 1, status: 'ok' };
    }
  } else if (field === 'invoiceNo') {
    next.invoiceNo = { value: val || null, confidence: 1, status: val ? 'ok' : 'missing', raw: rawValue };
  } else if (field === 'invoiceDate') {
    const iso = parseDisplayDateToIso(val);
    next.invoiceDate = { value: iso || null, confidence: 1, status: iso ? 'ok' : 'missing', raw: rawValue };
  } else if (field === 'placeOfSupply') {
    next.placeOfSupplyState = { value: val || null, confidence: 1, status: val ? 'ok' : 'missing', raw: rawValue };
    const supState = next.supplier.stateCode.value;
    if (supState && val) {
      next.taxMode = supState === val ? 'intra' : 'inter';
    }
  }
  return next;
}

export function updateInvoiceTotalRupees(invoice: ScanInvoice, field: EditableTotalField, rupeesText: string): ScanInvoice {
  const next: ScanInvoice = JSON.parse(JSON.stringify(invoice));
  const paise = rupeesToPaise(rupeesText);
  next.totals[field] = { value: paise, confidence: 1, status: 'ok', raw: rupeesText };
  return next;
}

export function updateInvoiceLineField(
  invoice: ScanInvoice,
  lineNo: number,
  field: 'description' | 'hsn' | 'qty' | 'rate' | 'taxable' | 'gstRate',
  rawValue: string
): ScanInvoice {
  const next: ScanInvoice = JSON.parse(JSON.stringify(invoice));
  const line = next.lines.find((l) => l.lineNo === lineNo);
  if (!line) return next;
  if (field === 'description') {
    line.description = { value: rawValue.trim() || null, confidence: 1, status: rawValue.trim() ? 'ok' : 'missing', raw: rawValue };
  } else if (field === 'hsn') {
    line.hsn = { value: rawValue.trim() || null, confidence: 1, status: rawValue.trim() ? 'ok' : 'missing', raw: rawValue };
  } else if (field === 'qty') {
    let q = 0;
    try { q = parseQty(rawValue); } catch { q = 0; }
    line.qtyMilli = { value: q, confidence: 1, status: 'ok', raw: rawValue };
    const rate = line.ratePaise.value ?? 0;
    const taxable = Math.round((q * rate) / 1000);
    line.taxableValuePaise = { value: taxable, confidence: 1, status: 'ok' };
  } else if (field === 'rate') {
    const rate = rupeesToPaise(rawValue);
    line.ratePaise = { value: rate, confidence: 1, status: 'ok', raw: rawValue };
    const q = line.qtyMilli.value ?? 0;
    const taxable = Math.round((q * rate) / 1000);
    line.taxableValuePaise = { value: taxable, confidence: 1, status: 'ok' };
  } else if (field === 'taxable') {
    line.taxableValuePaise = { value: rupeesToPaise(rawValue), confidence: 1, status: 'ok', raw: rawValue };
  } else if (field === 'gstRate') {
    const pct = parseFloat(rawValue.replace(/[^0-9.]/g, '')) || 0;
    line.gstRateBp = { value: Math.round(pct * 100), confidence: 1, status: 'ok', raw: rawValue };
  }
  return next;
}

export function recomputeInvoiceAndDraft(
  invoice: ScanInvoice,
  company: CompanyContext,
  fileHash = ''
): { invoice: ScanInvoice; model: ReviewModel; draft: ReturnType<typeof buildPurchaseDraft>; issues: Issue[] } {
  const cleanInv: ScanInvoice = { ...invoice, issues: [] };
  const checkInput = {
    invoice: cleanInv,
    companyGstin: company.gstin,
    fyStart: company.fyStart,
    fyEnd: company.fyEnd,
    today: company.today,
    lockedBefore: company.lockedBefore,
  };
  const checkRun = runAllChecks(checkInput);
  const score = finalStatus(cleanInv, checkRun.results);
  const allIssues = [...score.reasons, ...checkRun.issues];
  const verifiedInv: ScanInvoice = { ...cleanInv, status: score.status, issues: allIssues };

  const sm = matchSupplier(verifiedInv.supplier, company.ledgers);
  const im = verifiedInv.lines.map((l) => matchItem(l, company.items));
  const dup = findDuplicate(verifiedInv, company.knownInvoices, fileHash);
  const period = checkPeriod(verifiedInv.invoiceDate.value ?? company.today, company);
  const blockers = collectBlockers({ invoice: verifiedInv, supplierMatch: sm, duplicate: dup, period });
  const draft = buildPurchaseDraft({
    invoice: verifiedInv,
    company,
    supplierMatch: sm,
    itemMatches: im,
    attachmentHash: fileHash,
    blockedBy: blockers,
  });
  const model = buildReviewModel(verifiedInv, draft);
  return { invoice: verifiedInv, model, draft, issues: allIssues };
}
