// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { runVoucherControlChecks } from '../src/components/vouchers/voucherControlChecks';
import { VoucherControlWarningModal } from '../src/components/vouchers/VoucherControlWarningModal';
import { CostCentresPanel } from '../src/components/masters/CostCentresPanel';
import * as extrasService from '../src/services/voucherExtrasService';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Control Traders', financialYearStart: '2026-04-01' },
    groups: [{ id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense' }],
    ledgers: [
      { id: 'led_cash', name: 'Cash', groupId: 'grp_cash', groupName: 'Cash-in-Hand' },
      { id: 'led_rent', name: 'Rent Expense', groupId: 'grp_exp', groupName: 'Indirect Expenses' },
      { id: 'led_cust', name: 'Beta Retail', groupId: 'grp_debtors', groupName: 'Sundry Debtors' }
    ]
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 18 UI: Safety Control Modal & Budgets Panel', () => {
  it('detects negative cash, negative stock, and blocked credit limits cleanly', async () => {
    vi.spyOn(extrasService, 'checkNegativeCash').mockResolvedValue({ willBeNegative: true, currentBalancePaise: 50000 });
    vi.spyOn(extrasService, 'checkNegativeStock').mockResolvedValue({ willBeNegative: true, currentStockMilli: 2000 });
    vi.spyOn(extrasService, 'checkCreditLimit').mockResolvedValue({ creditLimitExceeded: true, creditLimitPaise: 500000, currentDuesPaise: 200000 });

    const issues = await runVoucherControlChecks({
      activeType: 'Sales',
      isOptional: false,
      partyLedgerId: 'led_cust',
      entries: [{ id: 'e1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 100000 }],
      stockEntries: [{ id: 's1', itemId: 'i1', itemName: 'Widget', hsnCode: '8471', qty: 5, qtyMilli: 5000, unitSymbol: 'Nos', ratePaise: 10000, amountPaise: 50000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 50000 }],
      totalAmountPaise: 400000,
      ledgers: [
        { id: 'led_cash', name: 'Cash', groupId: 'grp_cash', groupName: 'Cash-in-Hand', openingBalancePaise: 0, openingBalanceType: 'Dr', currentBalancePaise: 0, currentBalanceType: 'Dr' },
        { id: 'led_cust', name: 'Beta Retail', groupId: 'grp_debtors', groupName: 'Sundry Debtors', openingBalancePaise: 0, openingBalanceType: 'Dr', currentBalancePaise: 0, currentBalanceType: 'Dr' }
      ],
      groups: [],
      warnNegativeBalance: true,
      enforceCreditLimit: true,
      blockCreditLimit: true
    });

    expect(issues.map((i) => i.kind)).toEqual(['NEGATIVE_CASH', 'NEGATIVE_STOCK', 'CREDIT_LIMIT']);
    expect(issues.find((i) => i.kind === 'CREDIT_LIMIT')?.blocking).toBe(true);

    const onDismiss = vi.fn();
    const onProceed = vi.fn();
    render(<VoucherControlWarningModal issues={issues} hasBlockingIssue={true} onDismiss={onDismiss} onProceed={onProceed} />);
    expect(screen.getByText('Voucher Blocked by Safety Controls')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Proceed/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Go Back & Fix/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('switches to Budgets & Variance in CostCentresPanel and sets & deletes a budget', async () => {
    vi.spyOn(extrasService, 'fetchCostCategories').mockResolvedValue([]);
    vi.spyOn(extrasService, 'fetchCostCentres').mockResolvedValue([]);
    vi.spyOn(extrasService, 'fetchCostCentreSummary').mockResolvedValue([]);
    const saveSpy = vi.spyOn(extrasService, 'saveBudget').mockResolvedValue(undefined);
    const deleteSpy = vi.spyOn(extrasService, 'deleteBudgetEntry').mockResolvedValue(undefined);
    vi.spyOn(extrasService, 'listBudgets').mockResolvedValue([
      { id: 'b1', scope: 'ledger', refId: 'led_rent', targetName: 'Rent Expense', fyId: 'fy_2026_27', period: 'Annual', budgetedPaise: 5000000, actualPaise: 6000000, variancePaise: -1000000, utilizationPct: 120 }
    ]);

    render(<CostCentresPanel search="" />);
    fireEvent.click(screen.getByRole('button', { name: /Budgets & Variance/i }));

    await waitFor(() => {
      expect(screen.getAllByText('Rent Expense').length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText('120%')).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText('Budget amount'), { target: { value: '25000' } });
    fireEvent.click(screen.getByRole('button', { name: /Set Budget/i }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(expect.objectContaining({
        scope: 'ledger',
        fyId: 'fy_2026_27',
        amountPaise: 2500000
      }));
    });

    fireEvent.click(screen.getByLabelText('Delete budget Rent Expense'));
    await waitFor(() => expect(deleteSpy).toHaveBeenCalledWith('b1'));
  });
});
