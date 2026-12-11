// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createDefaultDraft } from '../src/context/useVoucherDraft';
import { VoucherDrCrPreviewStrip } from '../src/components/vouchers/VoucherDrCrPreviewStrip';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import type { Ledger } from '../src/types';

const sampleLedgers: Ledger[] = [
  { id: 'party_1', name: 'Dr Sanjay', groupId: 'g_debtors', groupName: 'Sundry Debtors', openingBalancePaise: 0, openingType: 'Dr' },
  { id: 'sales_1', name: 'GST State Sales @18%', groupId: 'g_sales', groupName: 'Sales Accounts', openingBalancePaise: 0, openingType: 'Cr' },
  { id: 'cgst_out', name: 'Output CGST @9%', groupId: 'g_duties', groupName: 'Duties & Taxes', openingBalancePaise: 0, openingType: 'Cr', isTaxLedger: true, rateBp: 900 },
  { id: 'sgst_out', name: 'Output SGST @9%', groupId: 'g_duties', groupName: 'Duties & Taxes', openingBalancePaise: 0, openingType: 'Cr', isTaxLedger: true, rateBp: 900 },
  { id: 'round_1', name: 'Round Off', groupId: 'g_ind_exp', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingType: 'Dr' },
  { id: 'disc_1', name: 'Discount Allowed', groupId: 'g_ind_exp', groupName: 'Indirect Expenses', openingBalancePaise: 0, openingType: 'Dr' }
];

describe('Phase 5 — Default Round-Off, Discounts & Dr/Cr Preview', () => {
  it('defaults roundOffMethod to nearest on new Sales/Purchase drafts', () => {
    expect(createDefaultDraft('Sales').roundOffMethod).toBe('nearest');
    expect(createDefaultDraft('Purchase').roundOffMethod).toBe('nearest');
    expect(createDefaultDraft('Payment').roundOffMethod).toBe('none');
  });

  it('auto-calculates nearest-rupee round-off and taxable cash discount cleanly', () => {
    const res = recalculateStockVoucherEntries(
      'Sales',
      [
        {
          id: 'se_1',
          itemId: 'it_1',
          itemName: 'Pipe',
          hsnCode: '3917',
          qty: 1,
          qtyMilli: 1000,
          unitSymbol: 'PCS',
          ratePaise: 10035,
          discountPercent: 0,
          amountPaise: 10035,
          gstRatePercent: 18,
          cgstPaise: 903,
          sgstPaise: 903,
          igstPaise: 0,
          totalPaise: 11841
        }
      ],
      'party_1',
      false,
      sampleLedgers,
      [
        { id: 'c_1', ledgerId: 'disc_1', ledgerName: 'Discount Allowed', amountPaise: -500, gstRateBp: 1800, taxableFlag: true }
      ],
      'nearest',
      'round_1',
      false,
      undefined,
      'sales_1'
    )!;
    expect(res).toBeTruthy();

    const totalDr = res.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = res.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(totalDr).toBe(totalCr);
    expect(res.entries.some((e) => e.ledgerId === 'round_1')).toBe(true);
    expect(res.entries.some((e) => e.ledgerId === 'disc_1' && e.type === 'Dr')).toBe(true);
  });

  it('renders collapsible Dr/Cr accounting preview with GST Payable vs ITC Credit tags', () => {
    render(
      <VoucherDrCrPreviewStrip
        voucherType="Sales"
        ledgers={sampleLedgers}
        entries={[
          { id: '1', ledgerId: 'party_1', ledgerName: 'Dr Sanjay', type: 'Dr', amountPaise: 11800 },
          { id: '2', ledgerId: 'sales_1', ledgerName: 'GST State Sales @18%', type: 'Cr', amountPaise: 10000 },
          { id: '3', ledgerId: 'cgst_out', ledgerName: 'Output CGST @9%', type: 'Cr', amountPaise: 900 },
          { id: '4', ledgerId: 'sgst_out', ledgerName: 'Output SGST @9%', type: 'Cr', amountPaise: 900 }
        ]}
      />
    );

    const toggleBtn = screen.getByText('Accounting Entries (Dr / Cr Preview)');
    fireEvent.click(toggleBtn);
    expect(screen.getAllByText('GST Payable (Liability)').length).toBe(2);
    expect(screen.getByText('Dr Sanjay')).toBeTruthy();
  });
});
