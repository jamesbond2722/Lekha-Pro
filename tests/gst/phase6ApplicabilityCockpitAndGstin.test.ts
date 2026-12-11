import { describe, expect, it } from 'vitest';
import { resolveApplicability, type GstDataFacts } from '../../src/shared/gstApplicability';
import { buildAttentionList, buildJourney, type CockpitFacts } from '../../src/components/gst/gstCockpitEngine';
import { validateIndianGstin } from '../../src/shared/gstinValidator';

const EMPTY_FACTS: GstDataFacts = {
  hasExemptOrNilSales: false,
  hasCapitalGoodsPurchases: false,
  hasUnpaidPurchasesOverWindow: false,
  hasRcmPurchases: false,
  hasExportOrSezParties: false,
};

describe('Batch 6A: GST Applicability Engine across company profiles', () => {
  it('disables GSTR-1/3B/2B/ITC for unregistered companies', () => {
    const res = resolveApplicability(
      { gstin: '', registrationType: 'unregistered', filingFrequency: 'monthly', aggregateTurnoverPaise: 0 },
      EMPTY_FACTS,
      '2026-12-10'
    );
    expect(res.isRegistered).toBe(false);
    expect(res.features.gstr1.applicable).toBe(false);
    expect(res.features.gstr3b.applicable).toBe(false);
    expect(res.features.gstr2bRecon.applicable).toBe(false);
    expect(res.features.itcReversalRule42.applicable).toBe(false);
  });

  it('enables CMP-08 & GSTR-4 and hides GSTR-1/3B/ITC for composition dealers', () => {
    const res = resolveApplicability(
      { gstin: '29ABCDE1234F1ZW', registrationType: 'composition', filingFrequency: 'quarterly_qrmp', aggregateTurnoverPaise: 80_000_000 },
      EMPTY_FACTS,
      '2026-12-10'
    );
    expect(res.features.cmp08.applicable).toBe(true);
    expect(res.features.gstr4.applicable).toBe(true);
    expect(res.features.gstr1.applicable).toBe(false);
    expect(res.features.gstr3b.applicable).toBe(false);
    expect(res.features.gstr2bRecon.applicable).toBe(false);
  });

  it('enables Rule 42 only when exempt/nil sales exist and 6-digit HSN above 5 Cr turnover', () => {
    const regularSmall = resolveApplicability(
      { gstin: '29ABCDE1234F1ZW', registrationType: 'regular', filingFrequency: 'monthly', aggregateTurnoverPaise: 200_000_000 },
      EMPTY_FACTS,
      '2026-12-10'
    );
    expect(regularSmall.hsnDigitsRequired).toBe(4);
    expect(regularSmall.features.itcReversalRule42.applicable).toBe(false);
    expect(regularSmall.features.eInvoice.applicable).toBe(false);

    const regularLargeMix = resolveApplicability(
      { gstin: '29ABCDE1234F1ZW', registrationType: 'regular', filingFrequency: 'monthly', aggregateTurnoverPaise: 600_000_000, hasExports: true },
      { ...EMPTY_FACTS, hasExemptOrNilSales: true, hasCapitalGoodsPurchases: true },
      '2026-12-10'
    );
    expect(regularLargeMix.hsnDigitsRequired).toBe(6);
    expect(regularLargeMix.features.itcReversalRule42.applicable).toBe(true);
    expect(regularLargeMix.features.itcReversalRule43.applicable).toBe(true);
    expect(regularLargeMix.features.exportSection.applicable).toBe(true);
    expect(regularLargeMix.features.eInvoice.applicable).toBe(true);
  });
});

describe('Batch 6B: GST Command Center Journey & Attention Ranking', () => {
  it('identifies the next actionable step and ranks attention items by rupee impact', () => {
    const facts: CockpitFacts = {
      isRegistered: true,
      salesCount: 25,
      purchasesCount: 12,
      imported2bCount: 10,
      matched2bCount: 7,
      unmatched2bCount: 3,
      itcAtRiskPaise: 3820000,
      healthIssueCount: 1,
      variancePaise: 12600,
      outputTaxPaise: 15000000,
      eligibleItcPaise: 9000000,
      netCashPayablePaise: 6000000,
      dueDateDisplay: '20-04-2026',
      gstr1Filed: false,
      gstr3bFiled: false,
    };

    const { steps, nextStep } = buildJourney(facts);
    expect(steps).toHaveLength(8);
    expect(nextStep?.id).toBe('match2b');

    const attention = buildAttentionList(facts);
    expect(attention[0].id).toBe('unmatched-2b');
    expect(attention[0].impactPaise).toBe(3820000);
  });
});

describe('Batch 6E: Offline Indian GSTIN Checksum Validator', () => {
  it('validates real GSTIN checksum and catches tampered check digits', () => {
    const valid = validateIndianGstin('29ABCDE1234F1ZW');
    expect(valid.valid).toBe(true);
    expect(valid.stateCode).toBe('29');
    expect(valid.pan).toBe('ABCDE1234F');

    const invalid = validateIndianGstin('29ABCDE1234F1Z5');
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toContain('checksum');
  });
});
