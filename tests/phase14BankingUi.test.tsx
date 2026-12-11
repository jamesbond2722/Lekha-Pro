// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BankingBrsView } from '../src/components/banking/BankingBrsView';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { isViewEnabled } from '../src/config/releaseScope';
import { bankingService } from '../src/services/bankingService';

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { name: 'Bank Test Traders' },
      ledgers: [
        { id: 'led_bank', name: 'SBI Current A/c', groupId: 'grp_bank_accounts', isBankOrCash: true, openingBalancePaise: 100000, openingBalanceType: 'Dr' }
      ],
      vouchers: [],
      currentDate: '2024-07-15',
      refreshData: vi.fn().mockResolvedValue(undefined)
    })
  };
});

describe('Phase 14 UI: Banking BRS, Cheque Register, PDC Toggle & Regularization', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => cleanup());

  it('enables banking view in releaseScope', () => {
    expect(isViewEnabled('banking')).toBe(true);
  });

  it('BankingBrsView loads BRS rows, reconciles, unreconciles & regularizes PDC vouchers', async () => {
    vi.spyOn(bankingService, 'getBrsRows').mockResolvedValue([
      { entryId: 'e1', voucherId: 'v1', voucherNo: 'PMT-1', voucherType: 'Payment', date: '2024-07-05', partyName: 'Office Rent', debitPaise: 0, creditPaise: 30000, bankClearingDate: null, chequeNo: '000101' }
    ]);
    vi.spyOn(bankingService, 'getChequeRegister').mockResolvedValue([
      { id: 'c1', cheque_no: '000101', payee: 'Landlord', date: '2024-07-05', amount_paise: 30000, status: 'issued' } as any
    ]);
    vi.spyOn(bankingService, 'listPdcVouchers').mockResolvedValue([
      { id: 'v_pdc', voucher_number: 'PMT-PDC-1', voucher_type: 'Payment', date: '2024-08-01', party_name: 'Vendor X', total_paise: 45000, narration: 'PDC' }
    ]);
    const recSpy = vi.spyOn(bankingService, 'reconcileEntry').mockResolvedValue({} as any);
    const unrecSpy = vi.spyOn(bankingService, 'unreconcileEntry').mockResolvedValue(true);
    const regSpy = vi.spyOn(bankingService, 'regularizePdcVoucher').mockResolvedValue({} as any);

    render(<BankingBrsView />);
    expect(await screen.findByText('PMT-1')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Clear$/i }));
    expect(recSpy).toHaveBeenCalledWith(expect.objectContaining({ voucherEntryId: 'e1', bankLedgerId: 'led_bank' }));

    const undoBtn = await screen.findByTitle('Unreconcile entry');
    fireEvent.click(undoBtn);
    expect(unrecSpy).toHaveBeenCalledWith('e1');

    fireEvent.click(screen.getByRole('button', { name: /Post-Dated Vouchers/i }));
    expect(await screen.findByText('PMT-PDC-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Regularize to Books/i }));
    expect(regSpy).toHaveBeenCalledWith('v_pdc');
  });

  it('VoucherHeader toggles Current Dated / Post-Dated (PDC) on Payment vouchers', () => {
    const setIsPostDated = vi.fn();
    const fakeForm: any = {
      activeCompany: { name: 'Bank Test Traders' },
      activeType: 'Payment',
      changeVoucherType: vi.fn(),
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      invoiceMode: 'item',
      setInvoiceMode: vi.fn(),
      isOptional: false,
      setIsOptional: vi.fn(),
      isPostDated: false,
      setIsPostDated,
      instrumentType: 'Cheque',
      setInstrumentType: vi.fn(),
      onClose: vi.fn(),
      voucherNumber: 'PMT-1',
      setVoucherNumber: vi.fn(),
      voucherDate: '2024-07-15',
      setVoucherDate: vi.fn(),
      referenceNo: '000451',
      setReferenceNo: vi.fn(),
      isInterState: false
    };
    render(<VoucherHeader form={fakeForm} />);
    fireEvent.click(screen.getByRole('button', { name: 'Voucher Options' }));
    fireEvent.click(screen.getByRole('button', { name: /Current Dated/i }));
    expect(setIsPostDated).toHaveBeenCalledWith(true);
  });
});
