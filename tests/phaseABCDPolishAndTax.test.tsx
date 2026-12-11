// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { getPickerLedgers } from '../src/shared/ledgerPickerRules';
import { evaluateTdsTcsApplicability, findTdsTcsSection } from '../src/shared/tdsTcsCatalog';

describe('Phases A–D — Strict Ledger Filtering & Dual-Act TDS/TCS Engine', () => {
  it('excludes Sundry Creditors and unresolved grp_* ledgers from Contra and Payment Cr', () => {
    const ledgers = [
      { id: 'l_cash', name: 'Cash', groupId: 'grp_cash_in_hand', groupName: 'Cash-in-Hand' },
      { id: 'l_bank', name: 'Federal Bank', groupId: 'grp_bank_accounts', groupName: 'Bank Accounts' },
      { id: 'l_cred', name: 'ADI DISTRIBUTORS', groupId: 'grp_sundry_creditors', groupName: 'Sundry Creditors' },
      { id: 'l_debt', name: 'Dr Sanjay', groupId: 'grp_sundry_debtors', groupName: 'Sundry Debtors' },
      { id: 'l_unres', name: 'Mystery Imported Ledger', groupId: 'grp_unknown_custom', groupName: 'grp_unknown_custom' }
    ];

    const contra = getPickerLedgers({ voucherType: 'Contra', field: 'line', ledgers, groups: [] });
    expect(contra.map((l) => l.id)).toEqual(['l_cash', 'l_bank']);

    const paymentCr = getPickerLedgers({ voucherType: 'Payment', field: 'account', ledgers, groups: [] });
    expect(paymentCr.map((l) => l.id)).toEqual(['l_cash', 'l_bank']);

    const paymentDr = getPickerLedgers({ voucherType: 'Payment', field: 'particulars', ledgers, groups: [] });
    expect(paymentDr.map((l) => l.id)).toContain('l_cred');
    expect(paymentDr.map((l) => l.id)).not.toContain('l_cash');
  });

  it('includes Finance Act 2025 rates (194H 2%, 194T, 206C TCS) and evaluates turnover & threshold applicability', () => {
    const sec194h = findTdsTcsSection('194H');
    expect(sec194h?.rateBpCompany).toBe(200);
    expect(sec194h?.thresholdAnnualPaise).toBe(20_000_00);
    expect(sec194h?.newSection2025).toContain('393');

    const sec206c = findTdsTcsSection('206C_1H');
    expect(sec206c?.kind).toBe('TCS');
    expect(sec206c?.newSection2025).toContain('394');

    // Proprietor <= 1Cr is exempt from 194C
    const propBelow = evaluateTdsTcsApplicability({
      sectionCode: '194C',
      billAmountPaise: 50_000_00,
      partyYtdPaise: 0,
      entityType: 'PROPRIETORSHIP',
      turnoverBand: 'below_1cr',
      hasPan: true
    });
    expect(propBelow.applicable).toBe(false);

    // Company > 10Cr crossing 50L purchase triggers 194Q
    const q194 = evaluateTdsTcsApplicability({
      sectionCode: '194Q',
      billAmountPaise: 10_00_000_00,
      partyYtdPaise: 45_00_000_00,
      entityType: 'PRIVATE_LIMITED',
      turnoverBand: 'above_10cr',
      hasPan: true
    });
    expect(q194.applicable).toBe(true);
    expect(q194.rateBp).toBe(10);
  });
});
