// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DashboardQuickActions } from '../src/components/dashboard/DashboardQuickActions';
import { VoucherBankInstrumentBar } from '../src/components/vouchers/VoucherBankInstrumentBar';

describe('Phase 1 UI: Quick Actions & Bank Cheque Instrument Bar', () => {
  it('renders expanded quick actions and Recurring Bills trigger', () => {
    const openVoucherModal = vi.fn();
    const onOpenRecurring = vi.fn();

    render(
      <DashboardQuickActions
        openVoucherModal={openVoucherModal}
        cashLedgerId="led_cash"
        onOpenRecurring={onOpenRecurring}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /More Vouchers/i }));
    fireEvent.click(screen.getByText('Contra (Bank/Cash)'));
    expect(openVoucherModal).toHaveBeenCalledWith('Contra');

    fireEvent.click(screen.getByRole('button', { name: /More Vouchers/i }));
    fireEvent.click(screen.getByText('Credit Note'));
    expect(openVoucherModal).toHaveBeenCalledWith('Credit Note');

    fireEvent.click(screen.getByRole('button', { name: /More Vouchers/i }));
    fireEvent.click(screen.getByText('Debit Note'));
    expect(openVoucherModal).toHaveBeenCalledWith('Debit Note');

    fireEvent.click(screen.getByText('Recurring Bills'));
    expect(onOpenRecurring).toHaveBeenCalledTimes(1);
  });

  it('shows Cheque Date, Drawee Bank, and A/c Payee fields when Payment mode is Cheque', () => {
    const setChequeDate = vi.fn();
    const setBankName = vi.fn();
    const setAcPayee = vi.fn();

    const mockForm: any = {
      activeType: 'Payment',
      instrumentType: 'Cheque',
      chequeDate: '2026-05-12',
      setChequeDate,
      bankName: 'HDFC Bank',
      setBankName,
      acPayee: true,
      setAcPayee
    };

    const { rerender } = render(<VoucherBankInstrumentBar form={mockForm} />);
    expect(screen.getByLabelText(/Cheque Date/i)).toBeTruthy();
    expect(screen.getByLabelText(/Drawee \/ Bank/i)).toBeTruthy();
    expect(screen.getByText('A/c Payee Only')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Drawee \/ Bank/i), { target: { value: 'ICICI Main' } });
    expect(setBankName).toHaveBeenCalledWith('ICICI Main');

    rerender(<VoucherBankInstrumentBar form={{ ...mockForm, instrumentType: 'Cash' }} />);
    expect(screen.queryByLabelText(/Cheque Date/i)).toBeNull();
  });
});
