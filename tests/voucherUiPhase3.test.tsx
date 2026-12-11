// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherVisualGrid } from '../src/components/vouchers/VoucherVisualGrid';
import { InvoiceChargesSection } from '../src/components/vouchers/InvoiceChargesSection';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    groups: [
      { id: 'g1', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false },
      { id: 'g2', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false }
    ],
    pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: true }
  })
}));

afterEach(() => {
  cleanup();
});

describe('UI/UX Phase 3: Effortless Billing & Voucher Entry', () => {
  it('shows plain-English Payment and Receipt flow headings in VoucherVisualGrid without harsh thick boxes', () => {
    const baseForm: any = {
      ledgers: [{ id: 'l1', name: 'HDFC Bank', groupId: 'g1', isBankOrCash: true }],
      activeType: 'Payment',
      openMasterModal: vi.fn(),
      givingLedgerId: '',
      setGivingLedgerId: vi.fn(),
      receivingLedgerId: '',
      setReceivingLedgerId: vi.fn(),
      visualAmountRupees: '1000',
      setVisualAmountRupees: vi.fn(),
      syncVisualToEntries: vi.fn(),
      entries: []
    };

    const { rerender } = render(<VoucherVisualGrid form={baseForm} />);
    expect(screen.getByText('Guided Entry: Record a Payment')).toBeTruthy();
    expect(screen.getByText('Paid From (Bank / Cash)')).toBeTruthy();
    expect(screen.getByText('Paid To (Party / Expense)')).toBeTruthy();

    rerender(<VoucherVisualGrid form={{ ...baseForm, activeType: 'Receipt' }} />);
    expect(screen.getByText('Guided Entry: Record a Receipt')).toBeTruthy();
    expect(screen.getByText('Received From (Party / Income)')).toBeTruthy();
    expect(screen.getByText('Deposited Into (Bank / Cash)')).toBeTruthy();
  });

  it('keeps InvoiceChargesSection compact when empty and renders primary accent Save button when balanced', () => {
    render(
      <InvoiceChargesSection
        ledgers={[]}
        charges={[]}
        onChangeCharges={vi.fn()}
        roundOffMethod="none"
        onChangeRoundOffMethod={vi.fn()}
        roundOffLedgerId=""
        onChangeRoundOffLedgerId={vi.fn()}
        roundOffPaise={0}
        openMasterModal={vi.fn()}
      />
    );
    expect(screen.queryByText('Round-Off Adjustment Ledger:')).toBeNull();
    expect(screen.getByLabelText('Round off method')).toBeTruthy();

    const footerForm: any = {
      activeType: 'Payment',
      narration: 'Rent paid',
      setNarration: vi.fn(),
      validation: { isBalanced: true, totalDrPaise: 50000, totalCrPaise: 50000, diffPaise: 0 },
      entries: [],
      stockEntries: [],
      handleSave: vi.fn(),
      onClose: vi.fn(),
      forceCloseVoucherTab: vi.fn()
    };
    render(<VoucherFooter form={footerForm} />);
    const saveBtn = screen.getByRole('button', { name: /Save Voucher \(Ctrl\+A\)/i });
    expect(saveBtn.className).toContain('bg-accent');
    expect(saveBtn.className).toContain('text-accent-fg');
    fireEvent.click(saveBtn);
    expect(footerForm.handleSave).toHaveBeenCalledTimes(1);
  });
});
