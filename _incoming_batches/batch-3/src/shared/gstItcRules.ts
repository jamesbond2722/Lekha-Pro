/**
 * gstItcRules.ts
 * ---------------------------------------------------------------------------
 * Sec 16 / 17(5) ITC eligibility detector. Pure function â€” no React, no DB.
 * Returns a structured result with `itcClass` + warning list + `overrideAvailable`.
 *
 * Never blocks. Every `17(5)` trap yields a compact warning with the exact
 * sub-clause so the accountant can confirm a statutory exception.
 * ---------------------------------------------------------------------------
 */
import type { ItcEligibilityInput, ItcEligibilityResult, ItcClass } from './gstBatch3Types';
import type { StatutoryWarning } from './gstBatch2Types';

function warn(
  code: string,
  title: string,
  message: string,
  citation?: string,
  amountPaise?: number,
  severity: 'info' | 'warning' | 'danger' = 'warning',
): StatutoryWarning {
  return { code, severity, title, message, citation, amountPaise };
}

function classify(input: ItcEligibilityInput, warnings: StatutoryWarning[]): ItcClass {
  // Hard blocks first â€” these override every exception.
  if (input.isCsr || input.supplyType === 'csr') {
    warnings.push(warn(
      '17_5_FA_CSR',
      'CSR expenditure â€” ITC blocked',
      'Sec 17(5)(fa) blocks ITC on CSR expenditure u/s 135 Companies Act 2013. No statutory exception exists.',
      'Sec 17(5)(fa) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  if (input.supplierRegistrationStatus === 'unregistered') {
    warnings.push(warn(
      '16_2_A_UNREGISTERED',
      'Unregistered supplier â€” ITC blocked',
      'Sec 16(2)(a) requires the supplier to be registered and the invoice to be in GSTR-2B. Consider a self-invoice for URP-RCM purchases only.',
      'Sec 16(2)(a) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  if (input.supplierRegistrationStatus === 'composition') {
    warnings.push(warn(
      '17_5_E_COMPOSITION',
      'Composition supplier â€” ITC blocked',
      'Sec 17(5)(e) blocks ITC on invoices from composition dealers.',
      'Sec 17(5)(e) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  if (input.isPersonal || input.supplyType === 'personal') {
    warnings.push(warn(
      '17_5_G_PERSONAL',
      'Personal use â€” ITC blocked',
      'Sec 17(5)(g) blocks ITC on goods/services used for personal consumption.',
      'Sec 17(5)(g) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  if (input.isFreeSample || input.supplyType === 'free_samples') {
    warnings.push(warn(
      '17_5_H_FREE_SAMPLES',
      'Free samples / gifts / lost â€” ITC blocked',
      'Sec 17(5)(h) blocks ITC on goods lost, stolen, destroyed, written off, or disposed of by way of gift or free samples.',
      'Sec 17(5)(h) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  // 17(5)(a) / (ab) Motor vehicles â‰¤ 13 seats â€” with statutorily recognised exceptions.
  if (input.supplyType === 'motor_vehicle' && (input.motorVehicleSeats ?? 0) <= 13) {
    const ex =
      input.isGoodsTransportVehicle ||
      input.isResale ||
      input.isPassengerTransport ||
      input.isDrivingSchool ||
      input.isDemoVehicle;
    if (!ex) {
      warnings.push(warn(
        '17_5_A_MOTOR_VEHICLE',
        'Motor vehicle â‰¤ 13 seats â€” ITC blocked',
        'Sec 17(5)(a) blocks ITC on motor vehicles for passenger transport with â‰¤ 13 seats. Exceptions exist for goods transport, resale, passenger transport services, driving school, and demo vehicles.',
        'Sec 17(5)(a) / (ab) CGST Act',
      ));
      return 'ineligible_17_5';
    } else {
      warnings.push(warn(
        '17_5_A_EXCEPTION_APPLIED',
        'Motor vehicle exception applied',
        'Statutory exception recognised for goods transport / resale / passenger transport / driving school / demo vehicle.',
        'Sec 17(5)(a) / (ab) proviso',
        undefined,
        'info',
      ));
    }
  }

  // 17(5)(b) Food & beverages, outdoor catering, beauty, health, club, life/health insurance.
  if (
    input.supplyType === 'food_beverage' ||
    input.supplyType === 'club_membership'
  ) {
    if (!input.isStatutoryEmployerObligation) {
      warnings.push(warn(
        '17_5_AB_FOB_HCL',
        'FOB HCL â€” ITC blocked',
        'Sec 17(5)(b) blocks ITC on food/beverages, outdoor catering, beauty/health services, club/health insurance unless a statutory employer obligation makes them obligatory.',
        'Sec 17(5)(b) CGST Act',
      ));
      return 'ineligible_17_5';
    } else {
      warnings.push(warn(
        '17_5_AB_EXCEPTION_APPLIED',
        'FOB HCL statutory employer obligation',
        'ITC allowed because the supply is a statutory employer obligation u/s 17(5)(b)(iii).',
        'Sec 17(5)(b)(iii) CGST Act',
        undefined,
        'info',
      ));
    }
  }

  // 17(5)(c) / (d) Construction of immovable property â€” except Plant & Machinery / non-capitalized repairs.
  if (input.supplyType === 'construction') {
    if (!input.isPlantAndMachinery && !input.isNonCapitalizedRepair) {
      warnings.push(warn(
        '17_5_C_CONSTRUCTION',
        'Construction â€” ITC blocked',
        'Sec 17(5)(c) / (d) blocks ITC on works contract services and goods/services for construction of immovable property, except Plant & Machinery and non-capitalized repairs.',
        'Sec 17(5)(c)/(d) CGST Act',
      ));
      return 'ineligible_17_5';
    } else {
      warnings.push(warn(
        '17_5_C_EXCEPTION_APPLIED',
        'Construction exception (P&M / non-capitalized repair)',
        'ITC allowed because the supply is Plant & Machinery or a non-capitalized repair u/s 17(5)(c)/(d) proviso.',
        'Sec 17(5)(c)/(d) proviso',
        undefined,
        'info',
      ));
    }
  }

  // Missing IRN under Rule 48(4) â€” for large taxpayers where e-invoice is applicable.
  if (!input.hasIrn && !input.hasValidEinvoice) {
    warnings.push(warn(
      'RULE_48_4_MISSING_IRN',
      'Missing IRN / e-invoice',
      'Rule 48(4) blocks ITC if the invoice is required to carry an IRN and none is present. Verify e-invoice applicability for the supplier.',
      'Rule 48(4) CGST Rules',
      undefined,
      'info',
    ));
  }

  // Non-business use.
  if (!input.isBusinessUse || input.supplyType === 'other' && !input.isTaxableOutwardUse) {
    warnings.push(warn(
      '17_1_NON_BUSINESS',
      'Non-business use',
      'Sec 17(1) requires apportionment of credit between business and non-business use. The non-business portion is blocked.',
      'Sec 17(1) CGST Act',
    ));
    return 'non_business_17_1';
  }

  // Exempt-supply-only use.
  if (!input.isTaxableOutwardUse) {
    warnings.push(warn(
      '17_2_EXEMPT_ONLY',
      'Exempt-supply-only use',
      'Sec 17(2) blocks ITC that is exclusively used for exempt supplies.',
      'Sec 17(2) CGST Act',
    ));
    return 'exempt_supply_only';
  }

  // Sec 16(3) â€” if Income-tax depreciation claimed on GST component of capital goods.
  if (input.supplyType === 'capital_goods' && input.isIncomeTaxDepreciationClaimedOnGst) {
    warnings.push(warn(
      '16_3_DEPRECIATION_ON_GST',
      'Sec 16(3) â€” depreciation claimed on GST',
      'Sec 16(3) blocks ITC on the GST component of capital goods when Income-tax depreciation u/s 32 is claimed on that GST component. Capitalize or expense the GST instead.',
      'Sec 16(3) CGST Act',
      undefined,
      'danger',
    ));
    return 'ineligible_17_5';
  }

  // Positive classification.
  if (input.supplyType === 'services') return 'eligible_services';
  if (input.supplyType === 'capital_goods') return 'eligible_capital_goods';
  if (!input.isTaxableOutwardUse) return 'common_credit';
  return 'eligible_inputs';
}

export function detectItcEligibilityWarnings(input: ItcEligibilityInput): ItcEligibilityResult {
  const warnings: StatutoryWarning[] = [];

  // URP-RCM gets an explicit 30-day self-invoice warning.
  if (input.isRcm && input.supplierRegistrationStatus === 'unregistered') {
    warnings.push(warn(
      'URP_RCM_SELF_INVOICE',
      'URP-RCM self-invoice due within 30 days',
      'Rule 47A requires a self-invoice within 30 days of the RCM supply. Delay risks Sec 122 penalty + Sec 50 interest.',
      'Rule 47A / Sec 31(3)(f) CGST Act',
      undefined,
      'info',
    ));
  }

  const itcClass = classify(input, warnings);

  // Override is available only for 17(5) traps that have statutory exceptions.
  const overrideAvailable =
    itcClass === 'ineligible_17_5' &&
    (input.supplyType === 'motor_vehicle' ||
     input.supplyType === 'construction' ||
     input.supplyType === 'food_beverage' ||
     input.supplyType === 'club_membership');

  return { itcClass, warnings, overrideAvailable };
}
