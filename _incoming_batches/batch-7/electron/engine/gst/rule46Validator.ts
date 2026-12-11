/**
 * rule46Validator.ts
 * ---------------------------------------------------------------------------
 * Batch 7 revision. B2C HSN digit relaxation:
 *   - ATO â‰¤ â‚¹5 Cr, B2C goods invoice: 4 digits (was 6 in Batch 2).
 *   - ATO > â‚¹5 Cr: 6 digits (unchanged).
 *   - B2B goods: 4 digits at any ATO (unchanged from Batch 2).
 *   - SAC (services): always 6 digits (unchanged).
 *
 * Callers can force strict mode via `options.strictB2cHsn: true` (useful for
 * customers who want maximum compliance headroom) or override the small-ATO
 * digit count via `options.b2cHsnDigitsAtSmallAto: 6`.
 *
 * All Batch 2 behaviour otherwise unchanged (serial, GSTIN regex, positive
 * qty/taxable, POS consistency, Sec 34(2) CN cutoff, Circular 251).
 * ---------------------------------------------------------------------------
 */
import type { Rule46InvoiceInput, Rule46Result, StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import type { Rule46ValidatorOptions } from '../../../src/shared/gstBatch7Types';

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}[Z]{1}[A-Z0-9]{1}$/;
const SERIAL_RE = /^[A-Z0-9\-\/]{1,16}$/;

function err(code: string, title: string, message: string, citation?: string): StatutoryWarning {
  return { code, severity: 'danger', title, message, citation };
}
function warn(code: string, title: string, message: string, citation?: string): StatutoryWarning {
  return { code, severity: 'warning', title, message, citation };
}
function info(code: string, title: string, message: string, citation?: string): StatutoryWarning {
  return { code, severity: 'info', title, message, citation };
}

function parseIsoDate(iso: string | undefined | null): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3]);
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function sec34_2CutoffIso(originalInvoiceDate: string, gstr9FilingDate?: string): string | null {
  const p = parseIsoDate(originalInvoiceDate);
  if (!p) return null;
  const fyStart = p.m >= 4 ? p.y : p.y - 1;
  const cutoff30Nov = `${fyStart + 1}-11-30`;
  if (gstr9FilingDate) {
    const g = parseIsoDate(gstr9FilingDate);
    if (g) {
      const g9Iso = `${g.y}-${String(g.m).padStart(2, '0')}-${String(g.d).padStart(2, '0')}`;
      return g9Iso < cutoff30Nov ? g9Iso : cutoff30Nov;
    }
  }
  return cutoff30Nov;
}

function isValidGstin(g: string | undefined | null): boolean {
  if (!g) return false;
  if (g.length !== 15) return false;
  return GSTIN_RE.test(g);
}

/**
 * Compute required HSN digits for a line.
 *
 * Batch 7 change: B2C goods at ATO â‰¤ â‚¹5 Cr now requires 4 digits (was 6).
 * Everything else unchanged.
 */
function requiredHsnDigits(
  isService: boolean,
  annualTurnoverPaise: number,
  hasRecipientGstin: boolean,
  options: Rule46ValidatorOptions,
): number {
  if (isService) return 6; // SAC
  const above5Cr = annualTurnoverPaise > 5_00_00_00_000;
  if (above5Cr) return 6;
  if (hasRecipientGstin) return 4; // B2B â‰¤ â‚¹5 Cr: 4 digits
  // B2C â‰¤ â‚¹5 Cr:
  if (options.strictB2cHsn) return 6;
  return options.b2cHsnDigitsAtSmallAto ?? 4;
}

export function validateRule46Invoice(
  input: Rule46InvoiceInput,
  options: Rule46ValidatorOptions = {},
): Rule46Result {
  const errors: StatutoryWarning[] = [];
  const warnings: StatutoryWarning[] = [];

  if (!SERIAL_RE.test(input.serialNo ?? '')) {
    errors.push(err('RULE_46_SERIAL', 'Invalid invoice serial number', `Serial "${input.serialNo}" must be 1â€“16 chars using A-Z, 0-9, -, /.`, 'Rule 46(b)'));
  }
  if (!isValidGstin(input.supplierGstin)) {
    errors.push(err('RULE_46_SUPPLIER_GSTIN', 'Invalid supplier GSTIN', `Supplier GSTIN "${input.supplierGstin ?? ''}" is not a valid 15-character GSTIN.`, 'Rule 46(e)'));
  }
  const isB2b = Boolean(input.recipientGstin);
  if (isB2b && !isValidGstin(input.recipientGstin)) {
    errors.push(err('RULE_46_RECIPIENT_GSTIN', 'Invalid recipient GSTIN', `Recipient GSTIN "${input.recipientGstin}" is not a valid 15-character GSTIN.`, 'Rule 46(f)'));
  }

  const lineTaxableSum = (input.lines ?? []).reduce((s, l) => s + Math.max(0, Math.trunc(l.taxablePaise)), 0);
  const isB2cBig = !isB2b && lineTaxableSum >= 50_00_000;
  if (isB2cBig) {
    if (!input.recipientName || !input.recipientAddress || !input.recipientStateCode) {
      errors.push(err('RULE_46_B2C_NAME_ADDR', 'B2C recipient details required', 'B2C invoices â‰¥ â‚¹50,000 require recipient Name, Address, and State Code.', 'Rule 46(f)'));
    }
  }

  for (let i = 0; i < (input.lines ?? []).length; i++) {
    const line = input.lines[i];
    if (!Number.isInteger(line.taxablePaise) || line.taxablePaise < 0) {
      errors.push(err('RULE_46_TAXABLE_NEG', `Line ${i + 1}: negative taxable value`, 'Taxable value must be a non-negative integer paise amount.', 'Rule 46(g)'));
    }
    if (!Number.isInteger(line.qtyMilli) || line.qtyMilli < 0) {
      errors.push(err('RULE_46_QTY_NEG', `Line ${i + 1}: negative quantity`, 'Quantity must be a non-negative integer qty_milli.', 'Rule 46(g)'));
    }
    if (input.isFinancialCn) continue;
    const digits = requiredHsnDigits(line.isService, input.annualTurnoverPaise, isB2b, options);
    const provided = (line.hsn ?? '').replace(/\D/g, '').length;
    if (provided < digits) {
      errors.push(err('RULE_46_HSN_DIGITS', `Line ${i + 1}: HSN/SAC length insufficient`, `${line.isService ? 'SAC' : 'HSN'} "${line.hsn}" needs at least ${digits} digits (ATO tier, B2B=${isB2b}).`, 'Rule 46(o) / Notif. 78/2020-CT'));
    }
  }

  const supplierState = (input.supplierStateCode ?? '').padStart(2, '0');
  const pos = (input.placeOfSupplyCode ?? '').padStart(2, '0');
  const isInterstateByPos = supplierState !== pos;
  const hasPositiveRateLines = (input.lines ?? []).some((l) => l.gstRatePercent > 0);
  if (!isInterstateByPos && hasPositiveRateLines) {
    warnings.push(warn('RULE_46_POS_INTRA', 'POS matches supplier state', 'This invoice looks intrastate. Confirm CGST+SGST split.', 'Rule 46(n)'));
  }

  if (input.documentType === 'credit_note' && !input.isFinancialCn && input.originalInvoiceDate) {
    const cutoff = sec34_2CutoffIso(input.originalInvoiceDate, input.gstr9FilingDate);
    if (cutoff) {
      const v = parseIsoDate(input.voucherDate);
      const c = parseIsoDate(cutoff);
      if (v && c) {
        const vIso = `${v.y}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
        if (vIso > cutoff) {
          warnings.push(warn('SEC_34_2_CN_CUTOFF', 'GST tax credit note past cutoff', `Credit note dated ${vIso} is past the Sec 34(2) cutoff (${cutoff}). Tax cannot be reduced via this note; treat as financial CN or bad debt.`, 'Sec 34(2) CGST Act'));
        }
      }
    }
  }

  if (input.documentType === 'credit_note' && input.isFinancialCn) {
    warnings.push(info('CIRCULAR_251_COMPLIANCE', 'Financial credit note', 'Financial CN leaves GST & recipient ITC untouched except tripartite end-customer inducement (Sec 2(31)) or contracted promo services.', 'Circular 251/08/2025-GST'));
  }

  if (input.documentType === 'invoice' && (supplierState === '96' || supplierState === '97')) {
    warnings.push(info('EXPORT_LUT_REQUIRED', 'Export invoice', 'Export invoices under LUT must record the LUT reference; without LUT, IGST is payable.', 'Rule 96A / Sec 16 IGST Act'));
  }

  return { ok: errors.length === 0, errors, warnings };
}