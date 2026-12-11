/**
 * electron/engine/gst/purchaseItcCheckEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 6A Purchase-Entry ITC Evaluation & Posting Orchestrator (Part G / G2):
 *   - Evaluates every purchase line across manual entry, scan, chatbot JSON,
 *     voice drafts, recurring vouchers, and legacy XML imports.
 *   - Automatically bypasses ITC prompts when the company is unregistered or
 *     under Composition scheme (GST is always expensed/capitalised).
 *   - Regular eligible purchases resolve silently with zero modal pop-ups.
 *   - Blocked/doubtful lines return structured warnings, statutory exception
 *     options, and integer-paise postings via `gstItcPostingHelper.ts`.
 * ---------------------------------------------------------------------------
 */

import { detectItcEligibilityWarnings } from '../../../src/shared/gstItcRules';
import {
  buildPurchaseItcEntries,
  type PostingResult,
} from '../../../src/shared/gstItcPostingHelper';
import type { ItcClass, ItcEligibilityInput } from '../../../src/shared/gstBatch3Types';
import type { GstHeadAmounts } from '../../../src/shared/gstBatch2Types';

export type LedgerItcNature =
  | 'eligible_inputs'
  | 'eligible_services'
  | 'eligible_capital_goods'
  | 'ineligible_17_5_food_beverage'
  | 'ineligible_17_5_motor_vehicle'
  | 'ineligible_17_5_club_membership'
  | 'ineligible_17_5_construction'
  | 'ineligible_17_5_csr'
  | 'ineligible_17_5_free_samples'
  | 'non_business_17_1'
  | 'exempt_supply_only'
  | 'common_credit'
  | 'ask_every_time';

export type UserItcChoice =
  | 'claim_itc'
  | 'expense_gst'
  | 'capitalise_gst'
  | 'claim_exception'
  | 'pending_ca_review';

export interface PurchaseLineItcInput {
  lineNo: number;
  ledgerId: string;
  ledgerName: string;
  isFixedAssetGroup?: boolean;
  ledgerItcNature: LedgerItcNature;
  rememberedExceptionCode?: string | null;
  taxablePaise: number;
  gst: GstHeadAmounts;
  isCapitalGoodsChoiceCapitaliseGst?: boolean;
  exceptionOverride?: {
    exceptionCode: string;
    note?: string;
  };
  userChoice?: UserItcChoice;
}

export interface EvaluatedPurchaseItcLine {
  lineNo: number;
  ledgerId: string;
  ledgerName: string;
  taxablePaise: number;
  totalGstPaise: number;
  itcClass: ItcClass;
  requiresPrompt: boolean;
  isCapitalGoods: boolean;
  headlineReason: string;
  legalCitation: string;
  overrideAvailable: boolean;
  suggestedExceptions: Array<{ code: string; label: string }>;
  posting: PostingResult;
}

export interface PurchaseVoucherItcSummary {
  companyCanClaimItc: boolean;
  lines: EvaluatedPurchaseItcLine[];
  totalEligibleItcPaise: number;
  totalBlockedOrExpensedGstPaise: number;
  hasAnyPromptRequired: boolean;
  hasCapitalGoodsPrompt: boolean;
}

const NATURE_TO_SUPPLY_TYPE: Record<LedgerItcNature, ItcEligibilityInput['supplyType']> = {
  eligible_inputs: 'goods',
  eligible_services: 'services',
  eligible_capital_goods: 'capital_goods',
  ineligible_17_5_food_beverage: 'food_beverage',
  ineligible_17_5_motor_vehicle: 'motor_vehicle',
  ineligible_17_5_club_membership: 'club_membership',
  ineligible_17_5_construction: 'construction',
  ineligible_17_5_csr: 'csr',
  ineligible_17_5_free_samples: 'free_samples',
  non_business_17_1: 'other',
  exempt_supply_only: 'goods',
  common_credit: 'goods',
  ask_every_time: 'other',
};

const EXCEPTIONS_BY_SUPPLY: Record<string, Array<{ code: string; label: string }>> = {
  food_beverage: [
    { code: '17_5_B_STATUTORY_EMPLOYER', label: 'Statutory obligation of employer under law (Sec 17(5)(b)(iii))' },
    { code: '17_5_B_ONWARD_SUPPLY', label: 'Used for making an outward taxable supply of the same category' },
  ],
  motor_vehicle: [
    { code: '17_5_A_GOODS_TRANSPORT', label: 'Used for transportation of goods' },
    { code: '17_5_A_PASSENGER_TRANSPORT', label: 'Used for passenger transportation business' },
    { code: '17_5_A_RESALE_DEMO', label: 'Further supply / resale or driving school' },
  ],
  construction: [
    { code: '17_5_C_PLANT_MACHINERY', label: 'Plant and machinery foundation/structural support' },
    { code: '17_5_C_REVENUE_REPAIR', label: 'Revenue repair not capitalised to immovable property' },
  ],
};

export function evaluatePurchaseVoucherItc(params: {
  companyGstScheme: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  partyLedgerId: string;
  supplierRegistrationStatus: 'registered' | 'unregistered' | 'composition' | 'unknown';
  supplierGstin: string | null;
  isRcm: boolean;
  hasValidEinvoice?: boolean;
  inputLedgerIds?: { igst?: string; cgst?: string; sgst?: string; cess?: string };
  lines: PurchaseLineItcInput[];
}): PurchaseVoucherItcSummary {
  const companyCanClaimItc = params.companyGstScheme === 'REGULAR';
  const evaluated: EvaluatedPurchaseItcLine[] = [];
  let totalEligibleItcPaise = 0;
  let totalBlockedOrExpensedGstPaise = 0;

  for (const line of params.lines) {
    const totalGst =
      line.gst.igstPaise + line.gst.cgstPaise + line.gst.sgstPaise + line.gst.cessPaise;

    // Unregistered or Composition buyers never claim ITC; GST is always part of cost.
    if (!companyCanClaimItc || totalGst === 0) {
      const posting = buildPurchaseItcEntries({
        itcClass: companyCanClaimItc ? 'eligible_inputs' : 'ineligible_17_5',
        purchaseLedgerId: line.ledgerId,
        partyLedgerId: params.partyLedgerId,
        taxablePaise: line.taxablePaise,
        gst: line.gst,
        inputLedgerIds: params.inputLedgerIds,
        isRcm: params.isRcm,
      });
      if (!companyCanClaimItc) totalBlockedOrExpensedGstPaise += totalGst;
      evaluated.push({
        lineNo: line.lineNo,
        ledgerId: line.ledgerId,
        ledgerName: line.ledgerName,
        taxablePaise: line.taxablePaise,
        totalGstPaise: totalGst,
        itcClass: companyCanClaimItc ? 'eligible_inputs' : 'ineligible_17_5',
        requiresPrompt: false,
        isCapitalGoods: Boolean(line.isFixedAssetGroup || line.ledgerItcNature === 'eligible_capital_goods'),
        headlineReason: companyCanClaimItc ? 'No GST on line' : 'Company is unregistered / composition: GST added to cost',
        legalCitation: companyCanClaimItc ? 'Sec 16 CGST Act' : 'Sec 10 / Sec 22 CGST Act',
        overrideAvailable: false,
        suggestedExceptions: [],
        posting,
      });
      continue;
    }

    const effectiveNature: LedgerItcNature = line.isFixedAssetGroup
      ? 'eligible_capital_goods'
      : line.ledgerItcNature;
    const supplyType = NATURE_TO_SUPPLY_TYPE[effectiveNature] || 'goods';
    const exCode = line.exceptionOverride?.exceptionCode || line.rememberedExceptionCode || undefined;

    const detection = detectItcEligibilityWarnings({
      voucherType: 'Purchase',
      isRcm: params.isRcm,
      supplierGstin: params.supplierGstin,
      supplierRegistrationStatus: params.supplierRegistrationStatus,
      hasIrn: Boolean(params.hasValidEinvoice),
      hasValidEinvoice: Boolean(params.hasValidEinvoice),
      supplyType,
      isBusinessUse: effectiveNature !== 'non_business_17_1',
      isTaxableOutwardUse: effectiveNature !== 'exempt_supply_only',
      isStatutoryEmployerObligation: exCode === '17_5_B_STATUTORY_EMPLOYER',
      isSameCategoryOutward: exCode === '17_5_B_ONWARD_SUPPLY',
      isGoodsTransportVehicle: exCode === '17_5_A_GOODS_TRANSPORT',
      isPassengerTransport: exCode === '17_5_A_PASSENGER_TRANSPORT',
      isResale: exCode === '17_5_A_RESALE_DEMO',
      isPlantAndMachinery: exCode === '17_5_C_PLANT_MACHINERY',
      isNonCapitalizedRepair: exCode === '17_5_C_REVENUE_REPAIR',
      isIncomeTaxDepreciationClaimedOnGst: Boolean(line.isCapitalGoodsChoiceCapitaliseGst),
    });

    const isEligible =
      detection.itcClass === 'eligible_inputs' ||
      detection.itcClass === 'eligible_services' ||
      detection.itcClass === 'eligible_capital_goods';

    const effectiveItcClass: ItcClass =
      line.userChoice === 'expense_gst' || line.userChoice === 'capitalise_gst'
        ? 'ineligible_17_5'
        : line.userChoice === 'claim_exception'
          ? 'eligible_inputs'
          : detection.itcClass;

    const posting = buildPurchaseItcEntries({
      itcClass: effectiveItcClass,
      purchaseLedgerId: line.ledgerId,
      partyLedgerId: params.partyLedgerId,
      taxablePaise: line.taxablePaise,
      gst: line.gst,
      inputLedgerIds: params.inputLedgerIds,
      isIncomeTaxDepreciationClaimedOnGst: Boolean(line.isCapitalGoodsChoiceCapitaliseGst),
      isRcm: params.isRcm,
    });

    if (posting.gstCapitalized) totalBlockedOrExpensedGstPaise += totalGst;
    else totalEligibleItcPaise += totalGst;

    const primaryWarn = detection.warnings[0];
    const hasRememberedDecision = Boolean(line.rememberedExceptionCode || line.userChoice);
    const isCapitalGoods = effectiveNature === 'eligible_capital_goods';

    evaluated.push({
      lineNo: line.lineNo,
      ledgerId: line.ledgerId,
      ledgerName: line.ledgerName,
      taxablePaise: line.taxablePaise,
      totalGstPaise: totalGst,
      itcClass: effectiveItcClass,
      requiresPrompt: (!isEligible || effectiveNature === 'ask_every_time') && !hasRememberedDecision,
      isCapitalGoods: isCapitalGoods && isEligible,
      headlineReason: primaryWarn?.message || 'ITC eligible under Section 16 CGST Act',
      legalCitation: primaryWarn?.citation || 'Sec 16(1) CGST Act',
      overrideAvailable: detection.overrideAvailable,
      suggestedExceptions: EXCEPTIONS_BY_SUPPLY[supplyType] || [],
      posting,
    });
  }

  return {
    companyCanClaimItc,
    lines: evaluated,
    totalEligibleItcPaise,
    totalBlockedOrExpensedGstPaise,
    hasAnyPromptRequired: evaluated.some((l) => l.requiresPrompt),
    hasCapitalGoodsPrompt: evaluated.some((l) => l.isCapitalGoods),
  };
}

/**
 * Suggests default ITC nature for existing company ledgers without hard-coding
 * ledger names into posting logic (used by Bulk Ledger GST Nature Review).
 */
export function suggestLedgerItcNature(ledgerName: string, groupName: string): LedgerItcNature {
  const hay = `${ledgerName} ${groupName}`.toLowerCase();
  if (/fixed\s*asset|plant|machinery|computer|furniture|equipment/.test(hay)) {
    return 'eligible_capital_goods';
  }
  if (/motor\s*car|vehicle|car\s*repair/.test(hay)) {
    return 'ineligible_17_5_motor_vehicle';
  }
  if (/food|beverage|catering|canteen|refreshment|staff\s*welfare/.test(hay)) {
    return 'ineligible_17_5_food_beverage';
  }
  if (/club|membership|health\s*insurance|life\s*insurance/.test(hay)) {
    return 'ineligible_17_5_club_membership';
  }
  if (/csr|corporate\s*social/.test(hay)) {
    return 'ineligible_17_5_csr';
  }
  if (/gift|free\s*sample/.test(hay)) {
    return 'ineligible_17_5_free_samples';
  }
  if (/personal|drawing/.test(hay)) {
    return 'non_business_17_1';
  }
  if (/consult|audit|legal|professional|rent|telephone|internet|service/.test(hay)) {
    return 'eligible_services';
  }
  return 'eligible_inputs';
}
