/**
 * LekhaPro: Phase 4A-1 — e-Invoice Applicability Advisor Engine
 * Evaluates company profile + voucher facts against the dated `gst_thresholds`
 * rules table and returns REQUIRED, NOT_REQUIRED, OPTIONAL, or BLOCKED.
 * Rule: Strictly <= 300 lines. Zero hard-coded thresholds.
 */

import type { SqliteDatabase } from '../../db/types';
import { loadGstThresholds } from './applicabilityFacts';
import {
  DEFAULT_GST_THRESHOLDS,
  type EinvoiceExemptCategory,
  type GstCompanyProfileInput,
  type GstThresholdMap
} from '../../../src/shared/gstApplicability';

export type EinvoiceAdvisorStatus = 'REQUIRED' | 'NOT_REQUIRED' | 'OPTIONAL' | 'BLOCKED';

export interface EinvoiceMissingItem {
  code: string;
  field: string;
  message: string;
  fixTarget: 'gst_setup' | 'party_master' | 'voucher' | 'stock_item';
}

export type EinvoiceVoucherSupplyCategory =
  | 'B2B'
  | 'B2C'
  | 'EXPWP'
  | 'EXPWOP'
  | 'SEZWP'
  | 'SEZWOP'
  | 'DEXP'
  | 'EXEMPT_NIL_NONGST';

export interface EinvoiceVoucherFactInput {
  voucherType: string;
  documentType?: 'INV' | 'CRN' | 'DBN' | 'BOS' | 'OTHER';
  voucherNumber?: string;
  voucherDate?: string;
  asOfDate?: string;
  isCancelled?: boolean;
  isRcm?: boolean;
  supplyCategory: EinvoiceVoucherSupplyCategory;
  recipientGstin?: string | null;
  totalInvoicePaise: number;
  hasAllItemHsn?: boolean;
}

export interface EinvoiceAdvisorDecision {
  status: EinvoiceAdvisorStatus;
  reason: string;
  ruleRef: string;
  thresholdPaise: number;
  reportingWindowDays: number | null;
  isReportingWindowExpired: boolean;
  missingItems: EinvoiceMissingItem[];
}

const EXEMPT_NOTES: Record<Exclude<EinvoiceExemptCategory, 'none'>, { label: string; ruleRef: string }> = {
  sez_unit: { label: 'Special Economic Zone (SEZ) Unit', ruleRef: 'Notification 61/2020-CT (SEZ Developers not exempt)' },
  bank_nbfc_insurer: { label: 'Insurer / Banking Company / Financial Institution / NBFC', ruleRef: 'Notification 13/2020-CT & Rule 54(2)' },
  gta: { label: 'Goods Transport Agency (GTA) transporting goods by road', ruleRef: 'Notification 13/2020-CT & Rule 54(3)' },
  passenger_transport: { label: 'Passenger Transportation Service Supplier', ruleRef: 'Notification 13/2020-CT & Rule 54(4)' },
  multiplex_cinema: { label: 'Multiplex Cinema Exhibition Admission Supplier', ruleRef: 'Notification 13/2020-CT & Rule 54(4A)' },
  govt_local_authority: { label: 'Government Department or Local Authority', ruleRef: 'Notification 23/2021-CT' },
  oidar_rule14: { label: 'OIDAR Person Registered under Rule 14', ruleRef: 'Notification 13/2020-CT' }
};

const ELIGIBLE_VOUCHERS = new Set(['Sales', 'Credit Note', 'Debit Note']);
const ELIGIBLE_SUPPLIES = new Set<EinvoiceVoucherSupplyCategory>(['B2B', 'EXPWP', 'EXPWOP', 'SEZWP', 'SEZWOP', 'DEXP']);
const RECIPIENT_GSTIN_SUPPLIES = new Set<EinvoiceVoucherSupplyCategory>(['B2B', 'SEZWP', 'SEZWOP', 'DEXP']);

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime();
  return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.floor((b - a) / 86_400_000);
}

const notRequired = (reason: string, ruleRef: string, thresholdPaise: number): EinvoiceAdvisorDecision => ({
  status: 'NOT_REQUIRED',
  reason,
  ruleRef,
  thresholdPaise,
  reportingWindowDays: null,
  isReportingWindowExpired: false,
  missingItems: []
});

export function evaluateEinvoiceApplicability(
  profile: GstCompanyProfileInput,
  voucher: EinvoiceVoucherFactInput,
  thresholdsInput?: Partial<GstThresholdMap>
): EinvoiceAdvisorDecision {
  const th: GstThresholdMap = { ...DEFAULT_GST_THRESHOLDS, ...(thresholdsInput || {}) };
  const thresholdPaise = th.EINVOICE_TURNOVER_PAISE;

  if (voucher.isCancelled) {
    return notRequired('Voucher is cancelled; cancelled documents are excluded from e-invoicing.', 'Rule 48(4) / IRP Guidelines', thresholdPaise);
  }

  const sellerGstin = (profile.gstin || '').trim().toUpperCase();
  if (!sellerGstin || profile.registrationType === 'unregistered') {
    return notRequired('Company is unregistered under GST; e-invoicing applies only to registered persons.', 'Rule 48(4) / Notification 13/2020-CT', thresholdPaise);
  }

  if (profile.registrationType === 'composition') {
    return notRequired('Composition taxpayers issue a Bill of Supply and are exempt from e-invoicing.', 'Section 10 / Notification 13/2020-CT', thresholdPaise);
  }

  const exemptCat: EinvoiceExemptCategory =
    profile.exemptCategory && profile.exemptCategory !== 'none'
      ? profile.exemptCategory
      : profile.registrationType === 'sez_unit'
        ? 'sez_unit'
        : 'none';

  if (exemptCat !== 'none') {
    const meta = EXEMPT_NOTES[exemptCat];
    return notRequired(`Exempt entity class: ${meta.label}.`, meta.ruleRef, thresholdPaise);
  }

  if (profile.eInvoiceOverride === false) {
    return notRequired('e-Invoicing is turned off by company override in GST Setup.', 'Company GST Setup Override', thresholdPaise);
  }

  const docType = voucher.documentType || (ELIGIBLE_VOUCHERS.has(voucher.voucherType) ? 'INV' : 'OTHER');
  if (docType === 'BOS' || docType === 'OTHER' || !ELIGIBLE_VOUCHERS.has(voucher.voucherType)) {
    return notRequired(`Document type (${voucher.voucherType}) does not require an IRN; only Tax Invoices, Credit Notes, and Debit Notes are covered.`, 'Rule 48(4) / Notification 13/2020-CT', thresholdPaise);
  }

  if (voucher.supplyCategory === 'B2C') {
    return notRequired('B2C supply to an unregistered consumer is excluded from e-invoicing.', 'Notification 13/2020-CT', thresholdPaise);
  }

  if (voucher.supplyCategory === 'EXEMPT_NIL_NONGST' || !ELIGIBLE_SUPPLIES.has(voucher.supplyCategory)) {
    return notRequired('Wholly exempt, nil-rated, or non-GST supply uses a Bill of Supply and does not require an IRN.', 'Rule 49 / GSTN e-Invoice FAQ', thresholdPaise);
  }

  const isMandatory = profile.eInvoiceOverride === true || profile.aggregateTurnoverPaise > thresholdPaise;
  const hasWindowCap = profile.aggregateTurnoverPaise >= th.EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE;
  const reportingWindowDays = hasWindowCap ? th.EINVOICE_REPORTING_WINDOW_DAYS : null;
  const isReportingWindowExpired = Boolean(
    reportingWindowDays !== null &&
    voucher.voucherDate &&
    voucher.asOfDate &&
    daysBetweenIso(voucher.voucherDate, voucher.asOfDate) > reportingWindowDays
  );

  const missingItems: EinvoiceMissingItem[] = [];
  if (sellerGstin.length !== 15) {
    missingItems.push({ code: 'SELLER_GSTIN_INVALID', field: 'Company GSTIN', message: 'Company 15-digit GSTIN is missing or invalid.', fixTarget: 'gst_setup' });
  }
  const buyerGstin = (voucher.recipientGstin || '').trim().toUpperCase();
  if (RECIPIENT_GSTIN_SUPPLIES.has(voucher.supplyCategory) && buyerGstin.length !== 15) {
    missingItems.push({ code: 'BUYER_GSTIN_MISSING', field: 'Party GSTIN', message: `Recipient 15-digit GSTIN is mandatory for ${voucher.supplyCategory} e-invoices.`, fixTarget: 'party_master' });
  }
  if (!voucher.voucherNumber || !voucher.voucherNumber.trim()) {
    missingItems.push({ code: 'DOC_NO_MISSING', field: 'Invoice Number', message: 'Invoice / Document number is required.', fixTarget: 'voucher' });
  }
  if (!voucher.voucherDate || !/^\d{4}-\d{2}-\d{2}$/.test(voucher.voucherDate)) {
    missingItems.push({ code: 'DOC_DATE_MISSING', field: 'Invoice Date', message: 'Valid document date is required.', fixTarget: 'voucher' });
  }
  if ((voucher.totalInvoicePaise || 0) <= 0) {
    missingItems.push({ code: 'TOTAL_VALUE_ZERO', field: 'Invoice Total', message: 'Invoice total value must be greater than ₹0.00.', fixTarget: 'voucher' });
  }
  if (voucher.hasAllItemHsn === false) {
    missingItems.push({ code: 'ITEM_HSN_MISSING', field: 'HSN / SAC Code', message: 'One or more line items are missing a valid HSN/SAC code.', fixTarget: 'stock_item' });
  }
  if (isReportingWindowExpired) {
    missingItems.push({ code: 'REPORTING_WINDOW_EXPIRED', field: 'Document Date (>30 days)', message: `Document is older than the ${reportingWindowDays}-day IRP reporting window for AATO >= ₹10 Crore.`, fixTarget: 'voucher' });
  }

  if (!isMandatory) {
    return {
      status: 'OPTIONAL',
      reason: `Company AATO is within the ₹${(thresholdPaise / 10_000_000).toFixed(0)} Crore mandatory threshold; voluntary IRN generation is permitted.`,
      ruleRef: 'Notification 10/2023-CT (Voluntary Reporting)',
      thresholdPaise,
      reportingWindowDays,
      isReportingWindowExpired,
      missingItems
    };
  }

  if (missingItems.length > 0) {
    return {
      status: 'BLOCKED',
      reason: `e-Invoice is mandatory (${voucher.supplyCategory}${voucher.isRcm ? ', RCM' : ''}), but ${missingItems.length} required detail(s) must be fixed before IRP export.`,
      ruleRef: 'Rule 48(4) / Notification 10/2023-CT',
      thresholdPaise,
      reportingWindowDays,
      isReportingWindowExpired,
      missingItems
    };
  }

  return {
    status: 'REQUIRED',
    reason: `e-Invoice IRN is mandatory for ${voucher.supplyCategory}${voucher.isRcm ? ' (RCM)' : ''} supply.`,
    ruleRef: 'Rule 48(4) / Notification 10/2023-CT',
    thresholdPaise,
    reportingWindowDays,
    isReportingWindowExpired,
    missingItems: []
  };
}

export function adviseEinvoiceForCompany(
  db: SqliteDatabase,
  profile: GstCompanyProfileInput,
  voucher: EinvoiceVoucherFactInput
): EinvoiceAdvisorDecision {
  const { map } = loadGstThresholds(db);
  return evaluateEinvoiceApplicability(profile, voucher, map);
}
