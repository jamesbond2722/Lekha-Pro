import { describe, it, expect } from 'vitest';
import {
  resolveGroupLineCode,
  resolveLedgerBaseLineCode,
  applyOppositeBalanceRule,
  mapLedgersToStatementLines,
  GroupMappingInput,
  LedgerMappingInput
} from '../electron/engine/statementMapping';

describe('Statement Mapping Engine (electron/engine/statementMapping.ts)', () => {
  const groups: GroupMappingInput[] = [
    { id: 'grp_curr_assets', name: 'Current Assets', parent_group_id: null, nature: 'Asset', fs_line_code: 'BS.A.C.OTH' },
    { id: 'grp_debtors', name: 'Sundry Debtors', parent_group_id: 'grp_curr_assets', nature: 'Asset', fs_line_code: 'BS.A.C.TR' },
    { id: 'grp_north_debtors', name: 'North Region Debtors', parent_group_id: 'grp_debtors', nature: 'Asset', fs_line_code: null },
    { id: 'grp_curr_liab', name: 'Current Liabilities', parent_group_id: null, nature: 'Liability', fs_line_code: 'BS.L.C.OTH' },
    { id: 'grp_creditors', name: 'Sundry Creditors', parent_group_id: 'grp_curr_liab', nature: 'Liability', fs_line_code: 'BS.L.C.TP.OTH' },
    { id: 'grp_bank', name: 'Bank Accounts', parent_group_id: 'grp_curr_assets', nature: 'Asset', fs_line_code: 'BS.A.C.CASH' },
    { id: 'grp_taxes', name: 'Duties & Taxes', parent_group_id: 'grp_curr_liab', nature: 'Liability', fs_line_code: 'BS.L.C.OTH' },
    { id: 'grp_suspense', name: 'Suspense A/c', parent_group_id: null, nature: 'Liability', fs_line_code: null }
  ];

  const groupsMap = new Map<string, GroupMappingInput>();
  groups.forEach((g) => groupsMap.set(g.id, g));

  describe('resolveGroupLineCode', () => {
    it('should return group fs_line_code when directly set', () => {
      expect(resolveGroupLineCode('grp_debtors', groupsMap)).toBe('BS.A.C.TR');
    });

    it('should inherit fs_line_code from parent group when group fs_line_code is null', () => {
      expect(resolveGroupLineCode('grp_north_debtors', groupsMap)).toBe('BS.A.C.TR');
    });

    it('should return null for group with null line and no parent', () => {
      expect(resolveGroupLineCode('grp_suspense', groupsMap)).toBeNull();
    });

    it('should handle circular parent references safely without hanging', () => {
      const circularMap = new Map<string, GroupMappingInput>([
        ['g1', { id: 'g1', name: 'G1', parent_group_id: 'g2', nature: 'Asset', fs_line_code: null }],
        ['g2', { id: 'g2', name: 'G2', parent_group_id: 'g1', nature: 'Asset', fs_line_code: null }]
      ]);
      expect(resolveGroupLineCode('g1', circularMap)).toBeNull();
    });
  });

  describe('resolveLedgerBaseLineCode', () => {
    it('should honor explicit fs_line_override on ledger', () => {
      const ledger: LedgerMappingInput = {
        id: 'led_custom',
        name: 'Custom Loan',
        group_id: 'grp_debtors',
        fs_line_override: 'BS.A.NC.LTLA'
      };
      expect(resolveLedgerBaseLineCode(ledger, groupsMap)).toBe('BS.A.NC.LTLA');
    });

    it('should resolve to BS.L.C.TP.MSME when creditor has msme_status = MICRO', () => {
      const ledger: LedgerMappingInput = {
        id: 'led_msme_vendor',
        name: 'Micro Vendor Tech',
        group_id: 'grp_creditors',
        msme_status: 'MICRO'
      };
      expect(resolveLedgerBaseLineCode(ledger, groupsMap)).toBe('BS.L.C.TP.MSME');
    });

    it('should resolve to BS.L.C.TP.OTH when creditor has msme_status = NONE', () => {
      const ledger: LedgerMappingInput = {
        id: 'led_normal_vendor',
        name: 'Normal Vendor',
        group_id: 'grp_creditors',
        msme_status: 'NONE'
      };
      expect(resolveLedgerBaseLineCode(ledger, groupsMap)).toBe('BS.L.C.TP.OTH');
    });
  });

  describe('applyOppositeBalanceRule', () => {
    it('Debtor with Dr balance stays under Trade Receivables BS.A.C.TR', () => {
      const res = applyOppositeBalanceRule('BS.A.C.TR', groupsMap.get('grp_debtors'), 'Dr', 500000);
      expect(res.effectiveLineCode).toBe('BS.A.C.TR');
      expect(res.isOppositeBalance).toBe(false);
    });

    it('Debtor with Cr balance moves to Other Current Liabilities BS.L.C.OTH (Customer advance)', () => {
      const res = applyOppositeBalanceRule('BS.A.C.TR', groupsMap.get('grp_debtors'), 'Cr', 250000);
      expect(res.effectiveLineCode).toBe('BS.L.C.OTH');
      expect(res.isOppositeBalance).toBe(true);
    });

    it('Creditor with Cr balance stays under Trade Payables BS.L.C.TP.OTH', () => {
      const res = applyOppositeBalanceRule('BS.L.C.TP.OTH', groupsMap.get('grp_creditors'), 'Cr', 300000);
      expect(res.effectiveLineCode).toBe('BS.L.C.TP.OTH');
      expect(res.isOppositeBalance).toBe(false);
    });

    it('Creditor with Dr balance moves to Other Current Assets BS.A.C.OTH (Supplier advance)', () => {
      const res = applyOppositeBalanceRule('BS.L.C.TP.OTH', groupsMap.get('grp_creditors'), 'Dr', 100000);
      expect(res.effectiveLineCode).toBe('BS.A.C.OTH');
      expect(res.isOppositeBalance).toBe(true);
    });

    it('Bank account with Cr balance moves to Short-term borrowings BS.L.C.BOR (Bank Overdraft)', () => {
      const res = applyOppositeBalanceRule('BS.A.C.CASH', groupsMap.get('grp_bank'), 'Cr', 450000);
      expect(res.effectiveLineCode).toBe('BS.L.C.BOR');
      expect(res.isOppositeBalance).toBe(true);
    });

    it('Duties & Taxes with Dr balance moves to Other Current Assets BS.A.C.OTH (GST Input Credit)', () => {
      const res = applyOppositeBalanceRule('BS.L.C.OTH', groupsMap.get('grp_taxes'), 'Dr', 180000);
      expect(res.effectiveLineCode).toBe('BS.A.C.OTH');
      expect(res.isOppositeBalance).toBe(true);
    });
  });

  describe('mapLedgersToStatementLines', () => {
    it('should map ledgers, calculate line balances, and identify unmapped accounts', () => {
      const validFormatLines = new Set(['BS.A.C.TR', 'BS.L.C.OTH', 'BS.L.C.TP.OTH', 'BS.A.C.OTH', 'BS.A.C.CASH']);

      const testLedgers: LedgerMappingInput[] = [
        { id: 'l1', name: 'Customer A', group_id: 'grp_debtors', balancePaise: 50000, balanceType: 'Dr' },
        { id: 'l2', name: 'Customer B (Advance)', group_id: 'grp_debtors', balancePaise: 20000, balanceType: 'Cr' },
        { id: 'l3', name: 'Vendor X', group_id: 'grp_creditors', balancePaise: 30000, balanceType: 'Cr' },
        { id: 'l4', name: 'Suspense Entry', group_id: 'grp_suspense', balancePaise: 5000, balanceType: 'Dr' }
      ];

      const res = mapLedgersToStatementLines(testLedgers, groups, validFormatLines);

      // Total Trial balance sum
      expect(res.trialBalanceTotalPaise.dr).toBe(55000); // 50000 + 5000
      expect(res.trialBalanceTotalPaise.cr).toBe(50000); // 20000 + 30000

      // Unmapped account: Suspense A/c
      expect(res.unmappedAccounts.length).toBe(1);
      expect(res.unmappedAccounts[0].id).toBe('l4');
      expect(res.unmappedAccounts[0].name).toBe('Suspense Entry');

      // Mapped lines
      expect(res.lineBalances['BS.A.C.TR']?.drPaise).toBe(50000);
      // Customer B moved to BS.L.C.OTH due to opposite balance (Cr)
      expect(res.lineBalances['BS.L.C.OTH']?.crPaise).toBe(20000);
      // Vendor X is BS.L.C.TP.OTH
      expect(res.lineBalances['BS.L.C.TP.OTH']?.crPaise).toBe(30000);
    });
  });
});
