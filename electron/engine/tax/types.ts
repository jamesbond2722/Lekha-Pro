/**
 * LekhaPro: TDS, TCS & Income Tax Types
 * Rule: Strictly < 300 lines.
 * Rule: All money in integer paise, all rates in integer basis points (rate_bp).
 */

export type DeducteeType =
  | 'company'
  | 'individual'
  | 'huf'
  | 'partnership'
  | 'trust'
  | 'foreign';

export type PanStatus = 'valid' | 'invalid' | 'applied' | 'not_available';

export interface SectionMapRecord {
  id: string;
  old_ref: string;
  new_ref: string | null;
  topic: string;
  created_at: string;
}

export interface TdsSectionRecord {
  id: string;
  section_code: string;
  nature_of_payment: string;
  rate_bp_company: number;
  rate_bp_individual: number;
  rate_bp_no_pan: number;
  threshold_single_paise: number;
  threshold_annual_paise: number;
  effective_from: string;
  effective_to: string | null;
  source_note: string | null;
  verified_on: string | null;
}

export interface TdsCertificateRecord {
  id: string;
  party_id: string;
  cert_no: string;
  section_code: string;
  rate_bp: number;
  valid_from: string;
  valid_to: string;
  limit_paise: number;
  utilized_paise: number;
  created_at: string;
  updated_at: string;
}

export interface TdsCalculationResult {
  applicable: boolean;
  sectionCode: string;
  basePaise: number;
  rateBp: number;
  tdsPaise: number;
  reason: string;
  lowerDeductionCertNo?: string;
  cumulativeCatchUpPaise?: number;
}

export interface TdsDeductionRecord {
  id: string;
  voucher_id: string;
  voucher_entry_id: string | null;
  party_id: string;
  section_code: string;
  base_paise: number;
  rate_bp: number;
  tds_paise: number;
  surcharge_paise: number;
  cess_paise: number;
  total_tds_paise: number;
  deducted_on: string;
  challan_id: string | null;
  is_cancelled: number;
  created_at: string;
}

export interface TdsChallanRecord {
  id: string;
  challan_no: string;
  bsr_code: string;
  date: string;
  section_code: string;
  amount_paise: number;
  interest_paise: number;
  fee_paise: number;
  total_paid_paise: number;
  filing_quarter: string;
  voucher_id: string | null;
  created_at: string;
}

export interface TcsRuleRecord {
  id: string;
  section_code: string;
  nature_of_goods: string;
  rate_bp: number;
  rate_bp_no_pan: number;
  threshold_paise: number;
  effective_from: string;
  effective_to: string | null;
}

export interface TaxAssetBlockRecord {
  id: string;
  block_name: string;
  depreciation_rate_bp: number;
  opening_wdv_paise: number;
  additions_more_than_180_days_paise: number;
  additions_less_than_180_days_paise: number;
  deletions_paise: number;
  fy_id: string;
  created_at: string;
}

export interface TaxDepreciationResult {
  blockName: string;
  rateBp?: number;
  openingWdvPaise: number;
  additionsFullPaise: number;
  additionsHalfPaise: number;
  deletionsPaise: number;
  allowableDepreciationPaise: number;
  closingWdvPaise: number;
}

export interface IncomeTaxComputation {
  entityType: string;
  financialYear: string;
  regime?: string;
  netProfitAsPerBooksPaise: number;
  addBackDepreciationBooksPaise: number;
  deductIncomeTaxDepreciationPaise: number;
  disallowancesPaise: number;
  taxableIncomePaise: number;
  taxRateBp: number;
  grossTaxPaise: number;
  cessPaise: number;
  totalTaxLiabilityPaise: number;
  tdsCreditsPaise: number;
  advanceTaxPaidPaise: number;
  netTaxPayableOrRefundPaise: number;
}

export interface AdvanceTaxInstalment {
  dueDate: string;
  percentage: number;
  cumulativeDuePaise: number;
  paidTillDatePaise: number;
  amountDueNowPaise: number;
}

export interface AdvanceTaxSchedule {
  totalEstimatedTaxPaise: number;
  instalments: AdvanceTaxInstalment[];
}
