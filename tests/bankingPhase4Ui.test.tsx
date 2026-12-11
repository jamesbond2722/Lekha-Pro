// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BankingBrsView } from '../src/components/banking/BankingBrsView';
import { bankingService } from '../src/services/bankingService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { name: 'Sharma Traders' },
      ledgers: [
        { id: 'led_bank', name: 'HDFC Bank A/c', groupId: 'grp_bank_accounts', isBankOrCash: true, openingBalancePaise: 500000, openingBalanceType: 'Dr' },
        { id: 'led_cash', name: 'Main Cash', groupId: 'grp_cash_in_hand', isBankOrCash: true, openingBalancePaise: 25000000, openingBalanceType: 'Dr' },
        { id: 'led_charges', name: 'Bank Charges', groupId: 'grp_indirect_expenses', isBankOrCash: false, openingBalancePaise: 0, openingBalanceType: 'Dr' }
      ],
      vouchers: [],
      currentDate: '2026-04-15',
      setActiveView: vi.fn(),
      refreshData: vi.fn().mockResolvedValue(undefined)
    })
  };
});

describe('Phase 4 UI: Cheque Books, Print Calibration, Bounce Modal, Advice & Cash Counter', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('manages cheque books, auto-picks cheque leaf, opens print & bounce modals', async () => {
    vi.spyOn(bankingService, 'getBrsRows').mockResolvedValue([
      { entryId: 'e1', voucherId: 'v1', voucherNo: 'PMT-101', voucherType: 'Payment', date: '2026-04-10', partyName: 'Bharat Steels', debitPaise: 0, creditPaise: 120000, bankClearingDate: null }
    ]);
    vi.spyOn(bankingService, 'getChequeRegister').mockResolvedValue([
      { id: 'c1', bank_ledger_id: 'led_bank', cheque_book_id: 'b1', cheque_no: '000101', voucher_id: 'v1', voucher_entry_id: 'e1', date: '2026-04-10', payee: 'Bharat Steels', amount_paise: 120000, status: 'issued', clearing_date: null, bounce_reason: null, is_post_dated: 0, created_at: '', updated_at: '' }
    ]);
    vi.spyOn(bankingService, 'listPdcVouchers').mockResolvedValue([]);
    vi.spyOn(bankingService, 'listChequeBooks').mockResolvedValue([
      { id: 'b1', ledger_id: 'led_bank', book_name: 'HDFC Main', series_from: 101, series_to: 150, width: 6, next_cheque_no: 102, status: 'active', created_at: '', updated_at: '' }
    ]);
    vi.spyOn(bankingService, 'getChequePrintConfig').mockResolvedValue(null);
    const saveCfgSpy = vi.spyOn(bankingService, 'saveChequePrintConfig').mockResolvedValue({} as any);
    const bounceSpy = vi.spyOn(bankingService, 'handleChequeBounce').mockResolvedValue({ id: 'c1', status: 'bounced', chargesVoucherId: 'vc1' } as any);
    const adviceSpy = vi.spyOn(bankingService, 'getPaymentAdvice').mockResolvedValue({
      voucherId: 'v1',
      voucherNumber: 'PMT-101',
      date: '2026-04-10',
      voucherType: 'Payment',
      partyName: 'Bharat Steels',
      partyBankName: 'SBI',
      partyAccountNo: '300112233',
      partyIfsc: 'SBIN0000456',
      amountPaise: 120000,
      narration: null,
      companyName: 'Sharma Traders',
      bankLedgerName: 'HDFC Bank A/c',
      bills: [{ refType: 'AgstRef', refName: 'INV-88', amountPaise: 120000, type: 'Dr' }]
    });

    render(<BankingBrsView />);
    expect(await screen.findByText('PMT-101')).toBeTruthy();

    // Open Payment Advice from BRS row
    fireEvent.click(screen.getByTitle('Payment Advice'));
    expect(await screen.findByText(/INV-88/i)).toBeTruthy();
    expect(adviceSpy).toHaveBeenCalledWith('v1');
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));

    // Switch to Cheque Register
    fireEvent.click(screen.getByRole('button', { name: /Cheque Register/i }));
    expect(await screen.findByText('000101')).toBeTruthy();
    expect(screen.getByText(/Next: 000102/i)).toBeTruthy();

    // Test Print Calibration save
    fireEvent.click(screen.getByRole('button', { name: /^Print$/i }));
    expect(await screen.findByText(/Cheque Leaf Print/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save Bank Layout/i }));
    expect(saveCfgSpy).toHaveBeenCalled();

    // Close print modal cleanly and open Bounce modal
    const closeBtns = screen.getAllByRole('button');
    fireEvent.click(closeBtns.find((b) => b.querySelector('svg.lucide-x'))!);

    fireEvent.click(screen.getByRole('button', { name: /^Bounce$/i }));
    expect(await screen.findByText(/Record Cheque Bounce/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Bounce/i }));
    expect(bounceSpy).toHaveBeenCalledWith(expect.objectContaining({ chequeRegisterId: 'c1', autoReverseVoucher: true }));
  }, 15000);

  it('tracks physical cash denominations and alerts on cash-in-hand limit', async () => {
    vi.spyOn(bankingService, 'getBrsRows').mockResolvedValue([]);
    vi.spyOn(bankingService, 'getChequeRegister').mockResolvedValue([]);
    vi.spyOn(bankingService, 'listPdcVouchers').mockResolvedValue([]);
    vi.spyOn(bankingService, 'listChequeBooks').mockResolvedValue([]);
    vi.spyOn(bankingService, 'getChequePrintConfig').mockResolvedValue(null);
    vi.spyOn(bankingService, 'checkCashLimit').mockResolvedValue({
      exceeds: true,
      currentBalancePaise: 25000000,
      limitPaise: 20000000,
      excessPaise: 5000000
    });
    vi.spyOn(bankingService, 'getCashCountHistory').mockResolvedValue([]);
    const recordSpy = vi.spyOn(bankingService, 'recordCashCount').mockResolvedValue({
      id: 'cc1', cash_ledger_id: 'led_cash', date: '2026-04-15',
      total_physical_paise: 500000, system_balance_paise: 25000000, discrepancy_paise: -24500000,
      narration: null, verified_by: null, created_at: ''
    });

    render(<BankingBrsView />);
    fireEvent.click(screen.getByRole('button', { name: /Cash Counter & Limits/i }));

    expect(await screen.findByText(/exceeds configured limit/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('₹500 Notes'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Cash Count/i }));

    expect(recordSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        cashLedgerId: 'led_cash',
        denominations: expect.objectContaining({ note500: 10 })
      })
    );
  });
});
