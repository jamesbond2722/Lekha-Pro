import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getPickerLedgers,
  groupNameFor,
  PICKER_RULES,
  PickerGroupLike,
  PickerLedgerLike
} from '../src/shared/ledgerPickerRules';

const groups: PickerGroupLike[] = [
  { id: 'grp_current_assets', name: 'Current Assets' },
  { id: 'grp_bank', name: 'Bank Accounts', parentGroupId: 'grp_current_assets' },
  { id: 'grp_cash', name: 'Cash-in-Hand', parentGroupId: 'grp_current_assets' },
  { id: 'grp_debtors', name: 'Sundry Debtors', parentGroupId: 'grp_current_assets' },
  { id: 'grp_loans_liability', name: 'Loans (Liability)' },
  { id: 'grp_secured_loans', name: 'Secured Loans', parentGroupId: 'grp_loans_liability' },
  { id: 'grp_creditors', name: 'Sundry Creditors' },
  { id: 'grp_sales', name: 'Sales Accounts' },
  { id: 'grp_purchase', name: 'Purchase Accounts' },
  { id: 'grp_direct_exp', name: 'Direct Expenses' },
  { id: 'grp_indirect_exp', name: 'Indirect Expenses' },
  { id: 'grp_direct_income', name: 'Direct Incomes' },
  { id: 'grp_duties', name: 'Duties & Taxes' },
  { id: 'grp_fixed', name: 'Fixed Assets' },
  { id: 'grp_capital', name: 'Capital Account' }
];

function ledger(id: string, name: string, groupId: string, extra: Partial<PickerLedgerLike> = {}): PickerLedgerLike {
  return { id, name, groupId, ...extra };
}

const ledgers: PickerLedgerLike[] = [
  ledger('l_cash', 'Cash', 'grp_cash'),
  ledger('l_bank', 'HDFC Bank', 'grp_bank'),
  ledger('l_debtor', 'Sharma Traders', 'grp_debtors'),
  ledger('l_creditor', 'Singh Hardware', 'grp_creditors'),
  ledger('l_sales', 'Sales', 'grp_sales'),
  ledger('l_purchase', 'Purchases', 'grp_purchase'),
  ledger('l_rent', 'Rent', 'grp_indirect_exp'),
  ledger('l_wages', 'Wages', 'grp_direct_exp'),
  ledger('l_commission', 'Commission Received', 'grp_direct_income'),
  ledger('l_cgst', 'GST Input CGST', 'grp_duties'),
  ledger('l_loan', 'SBI Term Loan', 'grp_secured_loans'),
  ledger('l_furniture', 'Office Furniture', 'grp_fixed'),
  ledger('l_capital', "Owner's Capital", 'grp_capital'),
  ledger('l_pl', 'Profit & Loss A/c', 'grp_capital', { isReserved: true })
];

const ids = (rows: PickerLedgerLike[]) => rows.map((r) => r.id);

describe('voucher account pickers show only the right ledgers', () => {
  it('Contra offers bank and cash only, never a debtor, expense or sales ledger', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Contra', ledgers, groups }));
    expect(rows).toContain('l_cash');
    expect(rows).toContain('l_bank');
    expect(rows).not.toContain('l_debtor');
    expect(rows).not.toContain('l_rent');
    expect(rows).not.toContain('l_sales');
    expect(rows).toHaveLength(2);
  });

  it('Contra hides the account already chosen on the other side', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Contra', ledgers, groups, otherSideLedgerId: 'l_cash' }));
    expect(rows).toEqual(['l_bank']);
  });

  it('Payment offers expenses, parties and loans, but not Sales or Purchase', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Payment', ledgers, groups }));
    expect(rows).toContain('l_rent');
    expect(rows).toContain('l_creditor');
    expect(rows).toContain('l_bank');
    expect(rows).not.toContain('l_sales');
    expect(rows).not.toContain('l_purchase');
  });

  it('Receipt offers incomes and debtors, but not Sales or Purchase', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Receipt', ledgers, groups }));
    expect(rows).toContain('l_commission');
    expect(rows).toContain('l_debtor');
    expect(rows).not.toContain('l_sales');
    expect(rows).not.toContain('l_purchase');
  });

  it('Sales offers the customer, cash, bank and Sales ledgers only', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Sales', ledgers, groups }));
    expect(rows).toEqual(expect.arrayContaining(['l_debtor', 'l_cash', 'l_bank', 'l_sales']));
    expect(rows).not.toContain('l_purchase');
    expect(rows).not.toContain('l_creditor');
  });

  it('Purchase offers the supplier, cash, bank and Purchase ledgers only', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Purchase', ledgers, groups }));
    expect(rows).toEqual(expect.arrayContaining(['l_creditor', 'l_purchase', 'l_cash', 'l_bank']));
    expect(rows).not.toContain('l_sales');
    expect(rows).not.toContain('l_debtor');
  });

  it('Journal shows everything except cash and bank', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Journal', ledgers, groups }));
    expect(rows).toContain('l_rent');
    expect(rows).toContain('l_capital');
    expect(rows).not.toContain('l_cash');
    expect(rows).not.toContain('l_bank');
  });

  it('matches sub-groups through the parent group', () => {
    // SBI Term Loan is under Secured Loans, whose parent is Loans (Liability).
    const rows = ids(getPickerLedgers({ voucherType: 'Journal', ledgers, groups }));
    expect(rows).toContain('l_loan');
  });

  it('never offers the reserved Profit & Loss head, inactive ledgers, or a raw id', () => {
    const withInactive = [...ledgers, ledger('l_old', 'Closed Bank', 'grp_bank', { isActive: false })];
    const rows = getPickerLedgers({ voucherType: 'Journal', ledgers: withInactive, groups });
    expect(ids(rows)).not.toContain('l_pl');
    expect(ids(rows)).not.toContain('l_old');
    for (const row of rows) {
      expect(row.name).not.toMatch(/^grp_/);
    }
  });

  it('the "show all ledgers" switch reveals the filtered-out accounts', () => {
    const rows = ids(getPickerLedgers({ voucherType: 'Contra', ledgers, groups, showAll: true }));
    expect(rows).toContain('l_debtor');
    expect(rows).not.toContain('l_pl');
  });

  it('shows a ledger whose group cannot be found rather than blocking it', () => {
    const orphan = ledger('l_orphan', 'Mystery Account', 'grp_unknown');
    const rows = ids(getPickerLedgers({ voucherType: 'Contra', ledgers: [orphan], groups }));
    expect(rows).toEqual(['l_orphan']);
  });

  it('returns a readable group name and never an internal id', () => {
    expect(groupNameFor(ledgers[1], groups)).toBe('Bank Accounts');
    expect(groupNameFor({ id: 'x', name: 'Odd', groupId: 'grp_missing', groupName: 'grp_missing' }, groups)).toBe('');
  });
});

describe('the rules table uses real group names', () => {
  const base = JSON.parse(
    readFileSync(join(process.cwd(), 'electron/templates/coa/base_groups.json'), 'utf8')
  ) as Array<{ name: string }>;
  const known = new Set(base.map((g) => g.name));

  it('every allowed or hidden group exists in the chart of accounts', () => {
    for (const rule of PICKER_RULES) {
      for (const name of [...rule.allow, ...(rule.hide || [])]) {
        expect(known.has(name), `${rule.voucherType} ${rule.field} uses unknown group "${name}"`).toBe(true);
      }
    }
  });

  it('every voucher type that can be entered has a rule', () => {
    const types = new Set(PICKER_RULES.map((r) => r.voucherType));
    for (const type of ['Contra', 'Payment', 'Receipt', 'Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Journal']) {
      expect(types.has(type), `no picker rule for ${type}`).toBe(true);
    }
  });
});
