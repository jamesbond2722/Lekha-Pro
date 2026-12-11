/**
 * rule46Validator.ts
 * ---------------------------------------------------------------------------
 * Pure Rule 46 invoice-format validator + Sec 34(2) 30-Nov GST-credit-note
 * cutoff warning. NEVER throws â€” returns { ok, errors, warnings }.
 *
 * Statutory grounding:
 *  - Rule 46: serial â‰¤ 16 chars (A-Z0-9-/), supplier GSTIN 15-char, recipient
 *    GSTIN (B2B) or Name+Address+State (B2C â‰¥ â‚¹50,000), HSN digit tiers based
 *    on ATO (> â‚¹5 Cr â†’ 6 digits B2B & B2C; â‰¤ â‚¹5 Cr â†’ 4 digits B2B;
 *    SAC always 6 digits), positive qty & taxable, Intra/Inter POS
 *    consistency.
 *  - Sec 34(2): GST tax Credit Note cannot reduce tax after 30-Nov of the
 *    following FY (or GSTR-9 filing date if earlier).
 *  - Circular 251/08/2025: Financial CN leaves GST/ITC untouched unless
 *    tripartite end-customer inducement or contracted promo services.
 *
 * All money is integer paise.
 * ---------------------------------------------------------------------------
 */
import type {
  Rule46InvoiceInput,
  Rule46Result,
  StatutoryWarning,
} from '../../../src/shared/gstBatch2Types';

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

/** Return "YYYY-MM-DD" -> { y, m, d } or null. */
function parseIsoDate(iso: string | undefined | null): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

/** Earlier-of 30-Nov of succeeding FY and gstr9FilingDate. Returns ISO string. */
function sec34_2CutoffIso(originalInvoiceDate: string, gstr9FilingDate?: string): string | null {
  const parsed = parseIsoDate(originalInvoiceDate);
  if (!parsed) return null;
  // Indian FY starts 1-Apr. If invoice is in Janâ€“Mar, succeeding FY is next year.
  const fyStartYear = parsed.m >= 4 ? parsed.y : parsed.y - 1;
  const cutoffYear = fyStartYear + 1;
  const cutoff30Nov = `${cutoffYear}-11-30`;
  if (gstr9FilingDate) {
    const g9 = parseIsoDate(gstr9FilingDate);
    if (g9) {
      const g9Iso = `${g9.y}-${String(g9.m).padStart(2, '0')}-${String(g9.d).padStart(2, '0')}`;
      return g9Iso < cutoff30Nov ? g9Iso : cutoff30Nov;
    }
  }
  return cutoff30Nov;
}

function isValidGstin(gstin: string | undefined | null): boolean {
  if (!gstin) return false;
  if (gstin.length !== 15) return false;
  return GSTIN_RE.test(gstin);
}

function requiredHsnDigits(isService: boolean, annualTurnoverPaise: number, hasRecipientGstin: boolean): number {
  if (isService) return 6; // SAC
  const above5Cr = annualTurnoverPaise > 5_00_00_00_000; // â‚¹5 Cr
  if (above5Cr) return 6;
  return hasRecipientGstin ? 4 : 6;
}

export function validateRule46Invoice(input: Rule46InvoiceInput): Rule46Result {
  const errors: StatutoryWarning[] = [];
  const warnings: StatutoryWarning[] = [];

  // --- Serial number
  if (!SERIAL_RE.test(input.serialNo ?? '')) {
    errors.push(err(
      'RULE_46_SERIAL',
      'Invalid invoice serial number',
      `Serial "${input.serialNo}" must be 1â€“16 chars using A-Z, 0-9, -, /.`,
      'Rule 46(b)',
    ));
  }

  // --- Supplier GSTIN
  if (!isValidGstin(input.supplierGstin)) {
    errors.push(err(
      'RULE_46_SUPPLIER_GSTIN',
      'Invalid supplier GSTIN',
      `Supplier GSTIN "${input.supplierGstin ?? ''}" is not a valid 15-character GSTIN.`,
      'Rule 46(e)',
    ));
  }

  // --- Recipient (B2B required GSTIN)
  const isB2b = Boolean(input.recipientGstin);
  if (isB2b && !isValidGstin(input.recipientGstin)) {
    errors.push(err(
      'RULE_46_RECIPIENT_GSTIN',
      'Invalid recipient GSTIN',
      `Recipient GSTIN "${input.recipientGstin}" is not a valid 15-character GSTIN.`,
      'Rule 46(f)',
    ));
  }

  // --- B2C â‰¥ â‚¹50,000 requires Name + Address + State
  const lineTaxableSum = (input.lines ?? []).reduce((s, l) => s + Math.max(0, Math.trunc(l.taxablePaise)), 0);
  const isB2cBig = !isB2b && lineTaxableSum >= 50_00_000; // â‚¹50,000
  if (isB2cBig) {
    if (!input.recipientName || !input.recipientAddress || !input.recipientStateCode) {
      errors.push(err(
        'RULE_46_B2C_NAME_ADDR',
        'B2C recipient details required',
        'B2C invoices â‰¥ â‚¹50,000 require recipient Name, Address, and State Code.',
        'Rule 46(f)',
      ));
    }
  }

  // --- HSN tiering per line
  for (let i = 0; i < (input.lines ?? []).length; i++) {
    const line = input.lines[i];
    if (!Number.isInteger(line.taxablePaise) || line.taxablePaise < 0) {
      errors.push(err(
        'RULE_46_TAXABLE_NEG',
        `Line ${i + 1}: negative taxable value`,
        'Taxable value must be a non-negative integer paise amount.',
        'Rule 46(g)',
      ));
    }
    if (!Number.isInteger(line.qtyMilli) || line.qtyMilli < 0) {
      errors.push(err(
        'RULE_46_QTY_NEG',
        `Line ${i + 1}: negative quantity`,
        'Quantity must be a non-negative integer qty_milli.',
        'Rule 46(g)',
      ));
    }
    // Financial CN bypasses HSN rules (Circular 251/08/2025).
    if (input.isFinancialCn) continue;
    const digits = requiredHsnDigits(line.isService, input.annualTurnoverPaise, isB2b);
    const provided = (line.hsn ?? '').replace(/\D/g, '').length;
    if (provided < digits) {
      errors.push(err(
        'RULE_46_HSN_DIGITS',
        `Line ${i + 1}: HSN/SAC length insufficient`,
        `${line.isService ? 'SAC' : 'HSN'} "${line.hsn}" needs at least ${digits} digits (ATO tier).`,
        'Rule 46(o) / Notif. 78/2020-CT',
      ));
    }
  }

  // --- Intra/Inter POS consistency (warning only, not blocking)
  const supplierState = (input.supplierStateCode ?? '').padStart(2, '0');
  const pos = (input.placeOfSupplyCode ?? '').padStart(2, '0');
  const isInterstateByPos = supplierState !== pos;
  const hasIgstLines = (input.lines ?? []).some((l) => !l.isService && l.gstRatePercent > 0);
  if (!isInterstateByPos && hasIgstLines) {
    warnings.push(warn(
      'RULE_46_POS_INTRA',
      'POS matches supplier state',
      'This invoice looks intrastate but carries a positive GST rate. Confirm CGST+SGST split.',
      'Rule 46(n)',
    ));
  }

  // --- Sec 34(2) GST tax credit-note cutoff
  if (input.documentType === 'credit_note' && !input.isFinancialCn && input.originalInvoiceDate) {
    const cutoff = sec34_2CutoffIso(input.originalInvoiceDate, input.gstr9FilingDate);
    if (cutoff) {
      const v = parseIsoDate(input.voucherDate);
      const c = parseIsoDate(cutoff);
      if (v && c) {
        const vIso = `${v.y}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`;
        const cIso = `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}`;
        if (vIso > cIso) {
          warnings.push(warn(
            'SEC_34_2_CN_CUTOFF',
            'GST tax credit note past cutoff',
            `Credit note dated ${vIso} is past the Sec 34(2) cutoff (${cIso}). Tax cannot be reduced via this note; treat as financial CN or bad debt.`,
            'Sec 34(2) CGST Act',
          ));
        }
      }
    }
  }

  // --- Circular 251/08/2025 compliance note for financial CNs
  if (input.documentType === 'credit_note' && input.isFinancialCn) {
    warnings.push(info(
      'CIRCULAR_251_COMPLIANCE',
      'Financial credit note',
      'Financial CN leaves GST & recipient ITC untouched except for tripartite end-customer inducement (Sec 2(31)) or contracted promo services.',
      'Circular 251/08/2025-GST',
    ));
  }

  // --- Exports must include shipping bill / LUT info (via export columns)
  //     Handled by VoucherExportSection; validator flags missing LUT when
  //     document type is an invoice and supplier state code is 96/97.
  if (input.documentType === 'invoice' && (supplierState === '96' || supplierState === '97')) {
    warnings.push(info(
      'EXPORT_LUT_REQUIRED',
      'Export invoice',
      'Export invoices under LUT must record the LUT reference; without LUT, IGST is payable.',
      'Rule 96A / Sec 16 IGST Act',
    ));
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}
