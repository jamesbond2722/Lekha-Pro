/**
 * gstr2bCutoffEngine.ts
 * ---------------------------------------------------------------------------
 * Pure cutoff engine for ITC timing and IMS (Invoice Management System).
 *
 * Statutory grounding:
 *  - Sec 16(4): ITC cutoff = EARLIER of 30-Nov of succeeding FY OR GSTR-9
 *    filing date. Exceptions:
 *      * Debit Notes follow the DEBIT NOTE's own date, not the original invoice.
 *      * Re-availment of earlier reversed ITC (Rule 37 / 37A) has NO Sec 16(4)
 *        time limit.
 *  - Rule 36(4): GSTR-2B generates on the 14th; ITC is restricted to 2B.
 *  - URP-RCM (Sec 31(3)(f), Rule 47A, Circular 211/05/2024): self-invoice
 *    due within 30 days. URP-RCM bypasses 2B hold; Sec 16(4) cutoff anchors
 *    to the FY of `self_invoice_date`, not the original supply.
 *  - IMS (Advisory 631, Oct 2025): Credit Notes stay Pending for ONLY 1 tax
 *    period (1 month / 1 quarter QRMP), then deemed accepted.
 *
 * All dates are ISO strings (YYYY-MM-DD). Integer paise only.
 * ---------------------------------------------------------------------------
 */
import type { StatutoryWarning } from '../../../src/shared/gstBatch2Types';
import { formatDisplayDate } from '../../../src/shared/periodLabels';

export interface CutoffInput {
  invoiceDate: string;
  fiscalYearStartIso: string;  // e.g. "2026-04-01"
  gstr9FilingDate?: string;    // earlier-of override when supplied
  isDebitNote: boolean;
  debitNoteDate?: string;
  isUrpRcm: boolean;
  selfInvoiceDate?: string;
  isReavailment: boolean;
  /** IMS CN pending period count — 0 when not a CN. */
  cnPendingPeriods?: number;
  isCreditNote?: boolean;
}

export interface CutoffResult {
  /** The date by which ITC must be claimed. */
  cutoffIso: string;
  /** True when the ITC is time-barred as of `asOfIso`. */
  timeBarred: boolean;
  /** Anchor date used (invoice / debit note / self-invoice). */
  anchorDateIso: string;
  /** Whether re-availment exemption applies (no Sec 16(4) bar). */
  reavailmentExempt: boolean;
  /** The cutoff that would apply without any exception (for audit trail). */
  baseCutoffIso: string;
  warnings: StatutoryWarning[];
}

function parseIso(iso: string | undefined | null): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return { y, m: mo, d };
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Compute FY start year from an anchor date (Indian FY starts 1-Apr). */
function fyStartYear(anchorIso: string): number {
  const a = parseIso(anchorIso);
  if (!a) return 0;
  return a.m >= 4 ? a.y : a.y - 1;
}

function cutoff30NovOfFollowingFy(anchorIso: string): string {
  const fy = fyStartYear(anchorIso);
  return `${fy + 1}-11-30`;
}

function earlierOf(a: string, b: string): string {
  return a < b ? a : b;
}

function warn(
  code: string,
  title: string,
  message: string,
  citation?: string,
  severity: 'info' | 'warning' | 'danger' = 'warning',
): StatutoryWarning {
  return { code, severity, title, message, citation };
}

/**
 * Main Sec 16(4) cutoff resolver.
 *
 * @param input CutoffInput
 * @param asOfIso Current-date anchor for the `timeBarred` boolean (defaults to
 *                today via caller). Tests pass an explicit date.
 */
export function computeSec16_4Cutoff(input: CutoffInput, asOfIso?: string): CutoffResult {
  const warnings: StatutoryWarning[] = [];

  // 1) Anchor date: DN → its own date; URP-RCM → self_invoice_date; else → invoiceDate.
  let anchor = input.invoiceDate;
  if (input.isDebitNote && input.debitNoteDate) {
    anchor = input.debitNoteDate;
    warnings.push(warn(
      'SEC_16_4_DN_ANCHOR',
      'Sec 16(4) anchored to Debit Note date',
      'For debit notes, the Sec 16(4) cutoff uses the debit note\'s own date, not the original invoice date.',
      'Sec 16(4) proviso',
      'info',
    ));
  }
  if (input.isUrpRcm && input.selfInvoiceDate) {
    anchor = input.selfInvoiceDate;
    warnings.push(warn(
      'SEC_16_4_URP_RCM_ANCHOR',
      'Sec 16(4) anchored to URP-RCM self-invoice date',
      'For URP-RCM purchases, the Sec 16(4) cutoff uses the FY of the self-invoice date.',
      'Circular 211/05/2024 / Rule 47A',
      'info',
    ));
  }

  // 2) Base cutoff: earlier of 30-Nov following FY OR GSTR-9 date.
  const base30Nov = cutoff30NovOfFollowingFy(anchor);
  let baseCutoff = base30Nov;
  if (input.gstr9FilingDate) {
    const g = parseIso(input.gstr9FilingDate);
    if (g) baseCutoff = earlierOf(base30Nov, input.gstr9FilingDate);
  }

  // 3) Re-availment exemption overrides everything.
  if (input.isReavailment) {
    warnings.push(warn(
      'SEC_16_4_REAVAILMENT_EXEMPT',
      'Re-availment has no Sec 16(4) bar',
      'ITC re-credit under Rule 37 / 37A is not subject to the Sec 16(4) 30-Nov cutoff.',
      'Sec 16(4) proviso / Rule 37A',
      'info',
    ));
    return {
      cutoffIso: '9999-12-31',
      timeBarred: false,
      anchorDateIso: anchor,
      reavailmentExempt: true,
      baseCutoffIso: baseCutoff,
      warnings,
    };
  }

  // 4) Time-barred boolean.
  const cutoff = baseCutoff;
  const asOf = asOfIso ?? new Date().toISOString().slice(0, 10);
  const timeBarred = asOf > cutoff;

  if (timeBarred) {
    warnings.push(warn(
      'SEC_16_4_TIME_BARRED',
      'ITC time-barred under Sec 16(4)',
      `Anchor date ${formatDisplayDate(anchor)} produces cutoff ${formatDisplayDate(cutoff)}. As of ${formatDisplayDate(asOf)}, this ITC is time-barred and must be reported in GSTR-3B Table 4(D)(2).`,
      'Sec 16(4) CGST Act',
      'danger',
    ));
  }

  // 5) IMS 1-period CN pending countdown (informational; engine returns the countdown).
  if (input.isCreditNote && (input.cnPendingPeriods ?? 0) > 0) {
    const remaining = Math.max(0, 1 - (input.cnPendingPeriods ?? 0));
    warnings.push(warn(
      'IMS_CN_PENDING',
      remaining === 0 ? 'IMS CN deemed accepted' : 'IMS CN pending',
      remaining === 0
        ? 'Credit Note has been pending for 1 tax period and is deemed accepted under IMS Advisory 631.'
        : 'Credit Note pending; action required within 1 tax period.',
      'IMS Advisory 631 (Oct 2025)',
      remaining === 0 ? 'warning' : 'info',
    ));
  }

  return {
    cutoffIso: cutoff,
    timeBarred,
    anchorDateIso: anchor,
    reavailmentExempt: false,
    baseCutoffIso: baseCutoff,
    warnings,
  };
}

/**
 * URP-RCM self-invoice 30-day Rule 47A validator.
 * Returns true when the self-invoice is WITHIN 30 days of the supply date.
 */
export function isUrpRcmSelfInvoiceWithin30Days(
  supplyDateIso: string,
  selfInvoiceDateIso: string,
): { ok: boolean; daysElapsed: number; warning: StatutoryWarning | null } {
  const supply = parseIso(supplyDateIso);
  const selfInv = parseIso(selfInvoiceDateIso);
  if (!supply || !selfInv) {
    return {
      ok: false,
      daysElapsed: 0,
      warning: warn(
        'URP_RCM_INVALID_DATE',
        'Invalid URP-RCM date',
        'Supply date or self-invoice date is not a valid ISO date.',
        'Rule 47A',
        'danger',
      ),
    };
  }
  const supplyMs = Date.UTC(supply.y, supply.m - 1, supply.d);
  const selfInvMs = Date.UTC(selfInv.y, selfInv.m - 1, selfInv.d);
  const daysElapsed = Math.floor((selfInvMs - supplyMs) / 86_400_000);
  if (daysElapsed > 30) {
    return {
      ok: false,
      daysElapsed,
      warning: warn(
        'URP_RCM_SELF_INVOICE_LATE',
        'URP-RCM self-invoice past 30 days',
        `Self-invoice was raised ${daysElapsed} days after supply (Rule 47A limit: 30). Delay risks Sec 122 penalty + Sec 50 interest.`,
        'Rule 47A CGST Rules',
        'warning',
      ),
    };
  }
  return { ok: true, daysElapsed, warning: null };
}

/**
 * GSTR-2B 14th-of-month cutoff (Rule 36(4)).
 * Returns the ISO date on which 2B for `period` ("MMYYYY") becomes available.
 */
export function gstr2bGenerationDate(period: string): string {
  const mm = period.slice(0, 2);
  const yyyy = period.slice(2);
  const nextMonth = Number(mm) === 12 ? 1 : Number(mm) + 1;
  const nextYear = Number(mm) === 12 ? Number(yyyy) + 1 : Number(yyyy);
  return toIso(nextYear, nextMonth, 14);
}
