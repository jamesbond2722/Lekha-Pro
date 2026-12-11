export type GstRegistrationType =
  | 'regular'
  | 'composition'
  | 'unregistered'
  | 'casual'
  | 'non_resident'
  | 'sez_unit'
  | 'sez_developer'
  | 'input_service_distributor'
  | 'tds_deductor'
  | 'tcs_operator';

export type GstFilingFrequency = 'monthly' | 'quarterly_qrmp';

export type EinvoiceExemptCategory =
  | 'none'
  | 'sez_unit'
  | 'bank_nbfc_insurer'
  | 'gta'
  | 'passenger_transport'
  | 'multiplex_cinema'
  | 'govt_local_authority'
  | 'oidar_rule14';

export type GstFeatureKey =
  | 'gstr1'
  | 'gstr3b'
  | 'gstr2bRecon'
  | 'itcReversalRule42'
  | 'itcReversalRule43'
  | 'itcReversalRule37'
  | 'rule46InvoiceChecks'
  | 'rule86bCap'
  | 'rule88aSetOff'
  | 'exportSection'
  | 'sezSection'
  | 'rcmSection'
  | 'eInvoice'
  | 'eWayBill'
  | 'qrmpMonthlyPayment'
  | 'cmp08'
  | 'gstr4'
  | 'tdsTcsPanel'
  | 'compositionRules'
  | 'dueDates';

export interface GstCompanyProfileInput {
  gstin?: string | null;
  registrationType: GstRegistrationType;
  filingFrequency: GstFilingFrequency;
  aggregateTurnoverPaise: number;
  hasExports?: boolean;
  hasSezSupplies?: boolean;
  dealsInExemptOrNil?: boolean;
  makesRcmPurchases?: boolean;
  isEcommerceOperator?: boolean;
  exemptCategory?: EinvoiceExemptCategory;
  eInvoiceOverride?: boolean | null;
}

export interface GstDataFacts {
  hasExemptOrNilSales: boolean;
  hasCapitalGoodsPurchases: boolean;
  hasUnpaidPurchasesOverWindow: boolean;
  hasRcmPurchases: boolean;
  hasExportOrSezParties: boolean;
}

export interface GstThresholdMap {
  EINVOICE_TURNOVER_PAISE: number;
  EWAY_INTERSTATE_PAISE: number;
  EWAY_INTRASTATE_PAISE: number;
  RULE_86B_MONTHLY_TAXABLE_PAISE: number;
  HSN_6_DIGIT_TURNOVER_PAISE: number;
  RULE_37_UNPAID_DAYS: number;
  B2CL_INTERSTATE_PAISE: number;
  EINVOICE_REPORTING_WINDOW_DAYS: number;
  EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE: number;
  EINVOICE_CANCEL_WINDOW_HOURS: number;
}

export const DEFAULT_GST_THRESHOLDS: GstThresholdMap = {
  EINVOICE_TURNOVER_PAISE: 500_000_000,
  EWAY_INTERSTATE_PAISE: 5_000_000,
  EWAY_INTRASTATE_PAISE: 10_000_000,
  RULE_86B_MONTHLY_TAXABLE_PAISE: 50_000_000,
  HSN_6_DIGIT_TURNOVER_PAISE: 500_000_000,
  RULE_37_UNPAID_DAYS: 180,
  B2CL_INTERSTATE_PAISE: 25_000_000,
  EINVOICE_REPORTING_WINDOW_DAYS: 30,
  EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE: 1_000_000_000,
  EINVOICE_CANCEL_WINDOW_HOURS: 24,
};

export interface FeatureApplicabilityDecision {
  applicable: boolean;
  reason: string;
  ruleRef?: string;
  howToEnable?: string;
}

export interface GstApplicabilityResult {
  isRegistered: boolean;
  registrationType: GstRegistrationType;
  hsnDigitsRequired: 4 | 6;
  features: Record<GstFeatureKey, FeatureApplicabilityDecision>;
}

const yes = (reason: string, ruleRef?: string): FeatureApplicabilityDecision => ({
  applicable: true,
  reason,
  ruleRef,
});

const no = (reason: string, ruleRef?: string, howToEnable?: string): FeatureApplicabilityDecision => ({
  applicable: false,
  reason,
  ruleRef,
  howToEnable,
});

export function resolveApplicability(
  profile: GstCompanyProfileInput,
  facts: GstDataFacts,
  _onDate: string,
  thresholds: Partial<GstThresholdMap> = {}
): GstApplicabilityResult {
  const th: GstThresholdMap = { ...DEFAULT_GST_THRESHOLDS, ...thresholds };
  const hasGstin = Boolean((profile.gstin || '').trim());
  const regType: GstRegistrationType = !hasGstin ? 'unregistered' : profile.registrationType;

  const hsnDigitsRequired: 4 | 6 =
    profile.aggregateTurnoverPaise > th.HSN_6_DIGIT_TURNOVER_PAISE ? 6 : 4;

  if (regType === 'unregistered') {
    const off = no(
      'Company is not registered under GST.',
      'Sec 22 / Sec 24',
      'Enter your 15-digit GSTIN in GST Setup.'
    );
    return {
      isRegistered: false,
      registrationType: 'unregistered',
      hsnDigitsRequired: 4,
      features: {
        gstr1: off,
        gstr3b: off,
        gstr2bRecon: off,
        itcReversalRule42: off,
        itcReversalRule43: off,
        itcReversalRule37: off,
        rule46InvoiceChecks: off,
        rule86bCap: off,
        rule88aSetOff: off,
        exportSection: off,
        sezSection: off,
        rcmSection: off,
        eInvoice: off,
        eWayBill: off,
        qrmpMonthlyPayment: off,
        cmp08: off,
        gstr4: off,
        tdsTcsPanel: off,
        compositionRules: off,
        dueDates: yes('General statutory due dates calendar.', 'CGST Act'),
      },
    };
  }

  if (regType === 'composition') {
    return {
      isRegistered: true,
      registrationType: 'composition',
      hsnDigitsRequired: 4,
      features: {
        gstr1: no('Composition dealers file CMP-08 / GSTR-4 instead of GSTR-1.', 'Sec 10'),
        gstr3b: no('Composition dealers do not file GSTR-3B.', 'Sec 10'),
        gstr2bRecon: no('Composition dealers cannot claim Input Tax Credit.', 'Sec 10(4)'),
        itcReversalRule42: no('Not applicable to composition taxpayers.', 'Sec 10(4)'),
        itcReversalRule43: no('Not applicable to composition taxpayers.', 'Sec 10(4)'),
        itcReversalRule37: no('Not applicable to composition taxpayers.', 'Sec 10(4)'),
        rule46InvoiceChecks: no('Composition dealers issue Bill of Supply, not Tax Invoice.', 'Rule 49'),
        rule86bCap: no('Rule 86B applies only to regular taxpayers.', 'Rule 86B'),
        rule88aSetOff: no('Composition tax is paid in cash without ITC set-off.', 'Sec 10'),
        exportSection: no('Composition dealers cannot make inter-state or export supplies.', 'Sec 10(2)'),
        sezSection: no('Composition dealers cannot supply to SEZ.', 'Sec 10(2)'),
        rcmSection: yes('Composition dealers still pay RCM tax on inward RCM supplies.', 'Sec 9(3)/9(4)'),
        eInvoice: no('E-invoicing does not apply to composition dealers.', 'Rule 48(4)'),
        eWayBill: yes('E-Way Bill applies when moving goods above threshold.', 'Rule 138'),
        qrmpMonthlyPayment: no('QRMP applies only to regular taxpayers.', 'Rule 61A'),
        cmp08: yes('Quarterly statement-cum-challan for composition dealers.', 'Rule 62'),
        gstr4: yes('Annual return for composition taxpayers.', 'Rule 62'),
        tdsTcsPanel: no('Only for TDS deductors / TCS operators.', 'Sec 51 / 52'),
        compositionRules: yes('Composition scheme turnover & Bill of Supply rules active.', 'Sec 10'),
        dueDates: yes('CMP-08 quarterly and GSTR-4 annual due dates.', 'Rule 62'),
      },
    };
  }

  const isRegularLike =
    regType === 'regular' ||
    regType === 'casual' ||
    regType === 'sez_unit' ||
    regType === 'sez_developer' ||
    regType === 'non_resident';

  const isExemptEntity =
    regType === 'sez_unit' ||
    (profile.exemptCategory !== undefined && profile.exemptCategory !== 'none');

  const eInvoiceEnabled =
    profile.eInvoiceOverride !== null && profile.eInvoiceOverride !== undefined
      ? Boolean(profile.eInvoiceOverride)
      : !isExemptEntity && profile.aggregateTurnoverPaise > th.EINVOICE_TURNOVER_PAISE;

  const hasExports = Boolean(profile.hasExports || facts.hasExportOrSezParties);
  const hasSez = Boolean(profile.hasSezSupplies || facts.hasExportOrSezParties || regType === 'sez_unit' || regType === 'sez_developer');
  const hasExemptMix = Boolean(profile.dealsInExemptOrNil || facts.hasExemptOrNilSales);
  const hasRcm = Boolean(profile.makesRcmPurchases || facts.hasRcmPurchases);

  return {
    isRegistered: true,
    registrationType: regType,
    hsnDigitsRequired,
    features: {
      gstr1: isRegularLike
        ? yes('Outward supply statement active.', 'Sec 37')
        : no('Not applicable for this registration type.'),
      gstr3b: isRegularLike
        ? yes('Summary return & tax payment active.', 'Sec 39')
        : no('Not applicable for this registration type.'),
      gstr2bRecon: isRegularLike
        ? yes('Auto-prepared inward supply statement matching active.', 'Rule 36(4)')
        : no('Not applicable for this registration type.'),
      itcReversalRule42: hasExemptMix
        ? yes('Both taxable and exempt/nil supplies exist.', 'Rule 42')
        : no('Not applicable - all sales are taxable.', 'Rule 42', 'Enable if you sell exempt or nil-rated goods/services.'),
      itcReversalRule43: facts.hasCapitalGoodsPurchases
        ? yes('Capital goods ITC register entries exist.', 'Rule 43')
        : no('Not applicable - no capital goods ITC entries recorded.', 'Rule 43', 'Mark a machinery/equipment purchase as capital goods.'),
      itcReversalRule37: facts.hasUnpaidPurchasesOverWindow
        ? yes(`Unpaid purchase bills older than ${th.RULE_37_UNPAID_DAYS} days found.`, 'Rule 37')
        : no(`No unpaid supplier bills exceeding ${th.RULE_37_UNPAID_DAYS} days.`, 'Rule 37'),
      rule46InvoiceChecks: isRegularLike
        ? yes(`Tax invoice format checks active (${hsnDigitsRequired}-digit HSN).`, 'Rule 46')
        : no('Applies only to regular tax invoices.', 'Rule 46'),
      rule86bCap: profile.aggregateTurnoverPaise > th.RULE_86B_MONTHLY_TAXABLE_PAISE
        ? yes('1% cash tax payment floor check active.', 'Rule 86B')
        : no('Monthly taxable turnover is within Rs 50 Lakh limit.', 'Rule 86B'),
      rule88aSetOff: isRegularLike
        ? yes('IGST-first ITC utilization order active.', 'Rule 88A / Sec 49A')
        : no('Not applicable.'),
      exportSection: hasExports
        ? yes('Export / LUT fields enabled on Sales vouchers.', 'Sec 16 IGST Act')
        : no('Company has no export supplies configured.', 'Sec 16 IGST Act', 'Enable exports in GST Setup or select a foreign party (State 96).'),
      sezSection: hasSez
        ? yes('SEZ supply / LUT fields enabled.', 'Sec 16 IGST Act')
        : no('Company has no SEZ supplies configured.', 'Sec 16 IGST Act', 'Enable SEZ in GST Setup or select an SEZ party (State 97).'),
      rcmSection: hasRcm
        ? yes('Reverse Charge Mechanism tracking active.', 'Sec 9(3) / 9(4)')
        : no('No RCM purchases recorded.', 'Sec 9(3) / 9(4)'),
      eInvoice: eInvoiceEnabled
        ? yes('IRN / E-Invoice generation enabled.', 'Rule 48(4)')
        : no('Turnover is below the E-Invoice threshold.', 'Rule 48(4)', 'Override in GST Setup if applicable.'),
      eWayBill: yes('E-Way Bill threshold monitoring active.', 'Rule 138'),
      qrmpMonthlyPayment: profile.filingFrequency === 'quarterly_qrmp'
        ? yes('Quarterly filing with monthly PMT-06 challan active.', 'Rule 61A')
        : no('Company files monthly returns.', 'Rule 61A'),
      cmp08: no('Applies only to composition dealers.', 'Rule 62'),
      gstr4: no('Applies only to composition dealers.', 'Rule 62'),
      tdsTcsPanel:
        regType === 'tds_deductor' || regType === 'tcs_operator' || profile.isEcommerceOperator
          ? yes('GST TDS / TCS compliance active.', 'Sec 51 / Sec 52')
          : no('Not registered as GST TDS deductor or E-Commerce TCS operator.', 'Sec 51 / Sec 52'),
      compositionRules: no('Company is not under composition scheme.', 'Sec 10'),
      dueDates: yes(
        profile.filingFrequency === 'quarterly_qrmp' ? 'QRMP quarterly due dates active.' : 'Monthly GSTR-1 & GSTR-3B due dates active.',
        'Sec 37 / 39'
      ),
    },
  };
}
