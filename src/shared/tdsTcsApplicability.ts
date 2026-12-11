import { findTdsTcsSection, sectionLabel, type TdsTcsVersion } from './tdsTcsCatalog';

export type ApplicabilityReasonCode =
  | 'NOT_IN_FORCE'
  | 'EXEMPT_DEDUCTOR'
  | 'TURNOVER_TOO_LOW'
  | 'PARTNERSHIP_ONLY'
  | 'BELOW_THRESHOLD'
  | 'NO_PAN_HIGHER_RATE'
  | 'APPLICABLE';

export interface TdsTcsApplicabilityInput {
  sectionCode: string;
  voucherDate: string;
  billAmountPaise: number;
  partyYtdPaise: number;
  deducteeType?: 'individual' | 'huf' | 'company' | 'firm' | 'other';
  panValid: boolean;
  deductorEntityType?: string;
  deductorTurnoverBand?: 'below_1cr' | '1cr_to_10cr' | 'above_10cr';
  taxAuditPrevYear?: boolean;
  /** Optional DB override version for the section */
  overrideVersion?: TdsTcsVersion;
}

export interface TdsTcsApplicabilityResult {
  applicable: boolean;
  taxableBasePaise: number;
  rateBp: number;
  reasonCode: ApplicabilityReasonCode;
  messageKey: string;
  message: string;
}

export function checkTdsTcsApplicability(input: TdsTcsApplicabilityInput): TdsTcsApplicabilityResult {
  const found = findTdsTcsSection(input.sectionCode, input.voucherDate);
  if (!found && !input.overrideVersion) {
    return {
      applicable: false,
      taxableBasePaise: 0,
      rateBp: 0,
      reasonCode: 'NOT_IN_FORCE',
      messageKey: 'tdsNotInForce',
      message: `Section ${input.sectionCode} is not in force on ${input.voucherDate}.`
    };
  }

  const def = found?.def;
  const ver = input.overrideVersion || found!.version;
  const label = def ? sectionLabel(def, input.voucherDate) : input.sectionCode;

  const isIndOrHuf =
    input.deductorEntityType === 'PROPRIETORSHIP' || input.deductorEntityType === 'HUF';
  const band = input.deductorTurnoverBand || 'below_1cr';

  if (def?.requiresTurnoverAbove10Cr && band !== 'above_10cr') {
    return {
      applicable: false,
      taxableBasePaise: 0,
      rateBp: 0,
      reasonCode: 'TURNOVER_TOO_LOW',
      messageKey: 'tdsTurnoverTooLow',
      message: `${label} applies only if prior-FY turnover > ₹10 Crore.`
    };
  }

  const isAuditExempt =
    def?.exemptBelowTaxAuditForIndHuf &&
    isIndOrHuf &&
    (input.taxAuditPrevYear !== undefined ? !input.taxAuditPrevYear : band === 'below_1cr');

  if (isAuditExempt) {
    return {
      applicable: false,
      taxableBasePaise: 0,
      rateBp: 0,
      reasonCode: 'EXEMPT_DEDUCTOR',
      messageKey: 'tdsExemptDeductor',
      message: `Proprietor/HUF without Tax Audit u/s 44AB is exempt from ${label}.`
    };
  }

  if (def?.partnershipOnly && input.deductorEntityType && !['PARTNERSHIP', 'LLP'].includes(input.deductorEntityType)) {
    return {
      applicable: false,
      taxableBasePaise: 0,
      rateBp: 0,
      reasonCode: 'PARTNERSHIP_ONLY',
      messageKey: 'tdsPartnershipOnly',
      message: `${label} applies only to Partnership Firms & LLPs.`
    };
  }

  const bill = Math.max(0, Math.round(input.billAmountPaise || 0));
  const ytd = Math.max(0, Math.round(input.partyYtdPaise || 0));
  const cumulative = ytd + bill;

  const singleHit = ver.thresholdSinglePaise > 0 && bill >= ver.thresholdSinglePaise;
  const annualHit = ver.thresholdAnnualPaise > 0 && cumulative >= ver.thresholdAnnualPaise;
  const noThreshold = ver.thresholdSinglePaise === 0 && ver.thresholdAnnualPaise === 0;

  if (!singleHit && !annualHit && !noThreshold) {
    const limitRs = Math.round((ver.thresholdAnnualPaise || ver.thresholdSinglePaise) / 100).toLocaleString('en-IN');
    return {
      applicable: false,
      taxableBasePaise: 0,
      rateBp: 0,
      reasonCode: 'BELOW_THRESHOLD',
      messageKey: 'tdsBelowThreshold',
      message: `Below ₹${limitRs} limit — no ${def?.kind || 'TDS'} needed.`
    };
  }

  let taxableBasePaise = bill;
  if (ver.deductOnExcess && ver.thresholdAnnualPaise > 0) {
    if (ytd >= ver.thresholdAnnualPaise) {
      taxableBasePaise = bill;
    } else {
      taxableBasePaise = Math.max(0, Math.min(bill, cumulative - ver.thresholdAnnualPaise));
    }
  }

  const isCompany = input.deducteeType === 'company';
  const baseRate = isCompany ? ver.rateBpCompany : ver.rateBpIndividual;
  const rateBp = input.panValid ? baseRate : ver.rateBpNoPan;
  const kind = def?.kind || 'TDS';

  if (!input.panValid) {
    return {
      applicable: true,
      taxableBasePaise,
      rateBp,
      reasonCode: 'NO_PAN_HIGHER_RATE',
      messageKey: 'tdsNoPanHigherRate',
      message: `No valid PAN: higher ${kind} rate (${(rateBp / 100).toFixed(2)}%) applies under ${label}.`
    };
  }

  return {
    applicable: true,
    taxableBasePaise,
    rateBp,
    reasonCode: 'APPLICABLE',
    messageKey: 'tdsApplicable',
    message: `${kind} applies (${(rateBp / 100).toFixed(2)}%) under ${label}.`
  };
}
