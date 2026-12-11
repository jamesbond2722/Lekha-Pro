// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { VoucherTdsPanel } from '../src/components/vouchers/VoucherTdsPanel';
import { Form26QAnd16ASection } from '../src/components/tax/Form26QAnd16ASection';
import { IncomeTaxAndPresumptiveCard } from '../src/components/tax/IncomeTaxAndPresumptiveCard';
import { taxService } from '../src/services/taxService';

describe('Phase 3 UI: Voucher TDS Panel, Form 26Q/16A, Income Tax & 44AD/44ADA', () => {
  it('calculates TDS and adjusts Cr entries cleanly inside VoucherTdsPanel', async () => {
    vi.spyOn(taxService, 'calculateTds').mockResolvedValue({
      applicable: true,
      sectionCode: '194J_PROF',
      basePaise: 5000000,
      rateBp: 1000,
      tdsPaise: 500000,
      reason: 'Single bill threshold exceeded'
    });
    const setEntries = vi.fn();
    const setTdsDeduction = vi.fn();

    render(
      <VoucherTdsPanel
        form={{
          activeType: 'Journal',
          invoiceMode: 'accounting',
          voucherDate: '2026-05-10',
          partyLedgerId: 'led_vendor',
          ledgers: [
            { id: 'led_exp', companyId: 'c1', name: 'Audit Fees', groupId: 'grp_exp', openingBalancePaise: 0, openingBalanceType: 'Dr' },
            { id: 'led_vendor', companyId: 'c1', name: 'CA Associates', groupId: 'grp_cr', openingBalancePaise: 0, openingBalanceType: 'Cr' },
            { id: 'led_tds', companyId: 'c1', name: 'TDS Payable', groupId: 'grp_dut', openingBalancePaise: 0, openingBalanceType: 'Cr', isTaxLedger: true }
          ],
          entries: [
            { id: 'e1', ledgerId: 'led_exp', ledgerName: 'Audit Fees', type: 'Dr', amountPaise: 5000000 },
            { id: 'e2', ledgerId: 'led_vendor', ledgerName: 'CA Associates', type: 'Cr', amountPaise: 5000000 }
          ],
          stockEntries: [],
          setEntries,
          setTdsDeduction
        } as any}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /TDS Deduction/i }));
    fireEvent.click(screen.getByRole('button', { name: /Calculate TDS/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /Deduct .* TDS/i })).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Deduct .* TDS/i }));
    expect(setTdsDeduction).toHaveBeenCalledWith(expect.objectContaining({ sectionCode: '194J_PROF', tdsPaise: 500000 }));
    expect(setEntries).toHaveBeenCalled();
  });

  it('loads Form 26Q rows and generates Form 16A certificate', async () => {
    vi.spyOn(taxService, 'getForm26Q').mockResolvedValue({
      rows: [{
        deducteePan: 'AAAFK1234C', deducteeName: 'KPMG Advisory LLP', sectionCode: '194J_PROF',
        paymentDate: '2026-05-10', amountPaidPaise: 5000000, tdsDeductedPaise: 500000,
        rateBp: 1000, challanBsrCode: '0510321', challanNo: 'CHN-281', challanDate: '2026-06-05'
      }],
      totalAmountPaise: 5000000,
      totalTdsPaise: 500000
    });
    vi.spyOn(taxService, 'getForm16A').mockResolvedValue({
      partyId: 'p1', partyName: 'KPMG Advisory LLP', partyPan: 'AAAFK1234C',
      sectionCode: '194J_PROF', quarter: 'Q1', totalGrossPaidPaise: 5000000, totalTdsDeductedPaise: 500000,
      items: [{ sectionCode: '194J_PROF', deductedOn: '2026-05-10', grossPaise: 5000000, rateBp: 1000, tdsPaise: 500000, challanNo: 'CHN-281' }]
    });

    render(
      <Form26QAnd16ASection
        ledgers={[{ id: 'p1', companyId: 'c1', name: 'KPMG Advisory LLP', groupId: 'g1', openingBalancePaise: 0, openingBalanceType: 'Cr' }]}
        companyName="Test Corp"
        fyLabel="2026-27"
        onError={vi.fn()}
      />
    );

    await waitFor(() => expect(screen.getByText('AAAFK1234C')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: 'Generate Form 16A' }));
    await waitFor(() => expect(screen.getByText(/Total TDS Certified:/i)).toBeTruthy());
  });

  it('computes Full Income Tax Slabs and 44AD/44ADA Presumptive Profit', async () => {
    vi.spyOn(taxService, 'computeIncomeTax').mockResolvedValue({
      entityType: 'proprietorship', financialYear: '2026-27',
      netProfitAsPerBooksPaise: 120000000, addBackDepreciationBooksPaise: 0,
      deductIncomeTaxDepreciationPaise: 10000000, disallowancesPaise: 0,
      taxableIncomePaise: 110000000, taxRateBp: 0, grossTaxPaise: 7500000,
      cessPaise: 300000, totalTaxLiabilityPaise: 7800000, tdsCreditsPaise: 0,
      advanceTaxPaidPaise: 0, netTaxPayableOrRefundPaise: 7800000
    });
    vi.spyOn(taxService, 'computePresumptiveTax').mockResolvedValue({
      deemedProfitPaise: 19000000, minimumRateBp: 600, scheme: '44AD'
    });

    render(<IncomeTaxAndPresumptiveCard netProfitPaise={120000000} fyId="fy_2026_27" fyLabel="2026-27" />);
    fireEvent.click(screen.getByRole('button', { name: 'Compute Tax' }));
    await waitFor(() => expect(screen.getByText(/Net Tax Liability:/i)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Calculate 44AD' }));
    await waitFor(() => expect(screen.getByText(/Minimum Presumptive Profit/i)).toBeTruthy());
  });
});
