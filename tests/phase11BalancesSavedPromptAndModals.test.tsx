// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { computeDraftLedgerBalances } from '../src/components/vouchers/voucherCurBalance';
import { VoucherSavedPrompt } from '../src/components/vouchers/VoucherSavedPrompt';
import { BillAllocationModal } from '../src/components/vouchers/BillAllocationModal';
import { CostCentreModal } from '../src/components/vouchers/CostCentreModal';

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s })
}));
vi.mock('../src/shortcuts/useShortcut', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shortcuts/useShortcut')>();
  return { ...actual, useShortcut: vi.fn() };
});
vi.mock('../src/services/voucherExtrasService', () => ({
  fetchPendingBills: vi.fn().mockResolvedValue([]),
  fetchCostCentres: vi.fn().mockResolvedValue([{ id: 'cc1', name: 'Mumbai Branch', kind: 'cost' }]),
  createCostCentre: vi.fn().mockResolvedValue({ id: 'cc2', name: 'Pune', kind: 'cost' })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 11: Live Cur Bal, VoucherSavedPrompt Alter & Allocation Modal Keys', () => {
  it('computes Cur Bal in integer paise using opening + posted + live draft delta', () => {
    const ledgers: any[] = [
      { id: 'l1', name: 'Cash', groupId: 'g1', openingBalancePaise: 50000, openingBalanceType: 'Dr' },
      { id: 'l2', name: 'Sales', groupId: 'g2', openingBalancePaise: 10000, openingBalanceType: 'Cr' }
    ];
    const vouchers: any[] = [
      { id: 'v1', date: '2026-01-10', entries: [{ ledgerId: 'l1', type: 'Dr', amountPaise: 25000 }, { ledgerId: 'l2', type: 'Cr', amountPaise: 25000 }] }
    ];
    const balances = computeDraftLedgerBalances(ledgers, vouchers, [{ ledgerId: 'l1', type: 'Dr', amountPaise: 15000 }]);
    expect(balances.l1).toContain('900.00');
    expect(balances.l1).toContain('Dr');
    expect(balances.l2).toContain('350.00');
    expect(balances.l2).toContain('Cr');
  });

  it('supports ArrowLeft/ArrowRight navigation and Alter Saved (E) in VoucherSavedPrompt', () => {
    const onAlterVoucher = vi.fn();
    const savedVoucher: any = { id: 'v99', voucherType: 'Receipt', voucherNumber: 'RCPT-99' };
    render(
      <VoucherSavedPrompt
        isOpen={true}
        voucherType="Receipt"
        voucherNumber="RCPT-99"
        savedVoucher={savedVoucher}
        onPrint={vi.fn()}
        onAlterVoucher={onAlterVoucher}
        onNewVoucher={vi.fn()}
        onClose={vi.fn()}
      />
    );

    const alterBtn = screen.getByRole('button', { name: /Alter Saved \(E\)/i });
    const closeBtn = screen.getByRole('button', { name: /Close \(Esc\)/i });
    alterBtn.focus();
    fireEvent.keyDown(alterBtn, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.keyDown(closeBtn, { key: 'e' });
    expect(onAlterVoucher).toHaveBeenCalledWith(savedVoucher);
  });

  it('supports Enter/Backspace navigation inside BillAllocationModal & CostCentreModal forms', async () => {
    const onSaveRefs = vi.fn();
    const { rerender } = render(
      <BillAllocationModal
        isOpen={true}
        onClose={vi.fn()}
        ledgerId="l1"
        ledgerName="Party A"
        entryType="Dr"
        entryAmountPaise={10000}
        voucherDate="2026-03-31"
        defaultRefName="BILL-1"
        existingRefs={[]}
        onSaveRefs={onSaveRefs}
      />
    );

    const methodSel = await screen.findByLabelText('Bill ref method');
    const refInput = screen.getByLabelText('Bill ref name') as HTMLInputElement;
    methodSel.focus();
    fireEvent.keyDown(methodSel, { key: 'Enter' });
    expect(document.activeElement).toBe(refInput);

    refInput.setSelectionRange(0, 0);
    fireEvent.keyDown(refInput, { key: 'Backspace' });
    expect(document.activeElement).toBe(methodSel);

    const onSaveAllocs = vi.fn();
    rerender(
      <CostCentreModal
        isOpen={true}
        onClose={vi.fn()}
        entryIndex={0}
        ledgerName="Rent"
        entryAmountPaise={10000}
        existingAllocs={[{ entryIndex: 0, costCentreId: 'cc1', costCentreName: 'Mumbai Branch', amountPaise: 10000 }]}
        onSaveAllocs={onSaveAllocs}
      />
    );

    const ccSel = await screen.findByLabelText('Pick cost centre');
    const ccAmt = screen.getByLabelText('Cost centre amount');
    ccSel.focus();
    fireEvent.keyDown(ccSel, { key: 'Enter' });
    expect(document.activeElement).toBe(ccAmt);
  });
});
