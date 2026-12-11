// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherRevenueLedgerRow } from '../src/components/vouchers/VoucherRevenueLedgerRow';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
});

describe('Round 1: VoucherRevenueLedgerRow filtering', () => {
  it('offers only Sales Accounts ledgers on a Sales voucher and hides Auditor Fees / Bank Charges', () => {
    const groups = [
      { id: 'grp_sales_accounts', name: 'Sales Accounts' },
      { id: 'grp_indirect_expenses', name: 'Indirect Expenses' },
      { id: 'grp_sundry_debtors', name: 'Sundry Debtors' }
    ];
    const ledgers = [
      { id: 'l_sales', name: 'GST Sales @18%', groupId: 'grp_sales_accounts', groupName: 'Sales Accounts' },
      { id: 'l_auditor', name: 'Auditor Fees', groupId: 'grp_indirect_expenses', groupName: 'Indirect Expenses' },
      { id: 'l_bank_chg', name: 'Bank Charges', groupId: 'grp_indirect_expenses', groupName: 'Indirect Expenses' },
      { id: 'l_party', name: 'Sharma Traders', groupId: 'grp_sundry_debtors', groupName: 'Sundry Debtors' }
    ];

    const form: any = {
      activeType: 'Sales',
      ledgers,
      groups,
      vouchers: [],
      salesLedgerId: '',
      setSalesLedgerId: vi.fn(),
      isDisplayMode: false
    };

    render(<VoucherRevenueLedgerRow form={form} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);

    expect(screen.getByText('GST Sales @18%')).toBeTruthy();
    expect(screen.queryByText('Auditor Fees')).toBeNull();
    expect(screen.queryByText('Bank Charges')).toBeNull();
    expect(screen.queryByText('Sharma Traders')).toBeNull();
  });
});
