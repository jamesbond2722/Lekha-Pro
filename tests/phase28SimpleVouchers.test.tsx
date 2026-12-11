// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherSimpleEntryGrid, supportsSimpleSingleEntry } from '../src/components/vouchers/VoucherSimpleEntryGrid';
import { VoucherStockGrid } from '../src/components/vouchers/VoucherStockGrid';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import type { VoucherEntry } from '../src/types';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    groups: [
      { id: 'grp_cash', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_bank', name: 'Bank Accounts', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false },
      { id: 'grp_debt', name: 'Sundry Debtors', nature: 'Asset', affectsGrossProfit: false }
    ],
    vouchers: [],
    currentDate: '2026-03-31',
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS }
  })
}));

const SAMPLE_LEDGERS: any[] = [
  { id: 'led_cash', name: 'Cash', groupId: 'grp_cash', groupName: 'Cash-in-Hand', isBankOrCash: true, openingBalancePaise: 500000, openingBalanceType: 'Dr' },
  { id: 'led_hdfc', name: 'HDFC Bank', groupId: 'grp_bank', groupName: 'Bank Accounts', isBankOrCash: true, openingBalancePaise: 2500000, openingBalanceType: 'Dr' },
  { id: 'led_rent', name: 'Office Rent', groupId: 'grp_exp', groupName: 'Indirect Expenses', isBankOrCash: false, openingBalancePaise: 0, openingBalanceType: 'Dr' },
  { id: 'led_tea', name: 'Staff Tea', groupId: 'grp_exp', groupName: 'Indirect Expenses', isBankOrCash: false, openingBalancePaise: 0, openingBalanceType: 'Dr' },
  { id: 'led_cust', name: 'Patel Traders', groupId: 'grp_debt', groupName: 'Sundry Debtors', isBankOrCash: false, state: 'Karnataka' }
];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 28: Tally-Simple Payment/Receipt/Contra & Calm 6-Column Item Invoice', () => {
  it('defaults new companies to Simple Entry + Item Invoice while keeping Gateway Menu on Home', () => {
    expect(DEFAULT_PLUGIN_SETTINGS.defaultVisualMode).toBe(true);
    expect(DEFAULT_PLUGIN_SETTINGS.homeLayoutMode).toBe('gateway');
    expect(DEFAULT_PLUGIN_SETTINGS.showGstBreakup).toBe(false);
  });

  it('supports Simple Payment (single Cash/Bank header + multiple Paid To rows) with balanced Dr/Cr entries & keyboard flow', () => {
    let latestEntries: VoucherEntry[] = [];
    const SimpleHarness: React.FC = () => {
      const [entries, setEntries] = useState<VoucherEntry[]>([
        { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 150000 },
        { id: 'c1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 150000 }
      ]);
      latestEntries = entries;

      return (
        <div>
          <VoucherSimpleEntryGrid
            form={{
              ledgers: SAMPLE_LEDGERS,
              activeType: 'Payment',
              entries,
              setEntries: (next: VoucherEntry[]) => {
                latestEntries = next;
                setEntries(next);
              },
              givingLedgerId: 'led_cash',
              setGivingLedgerId: vi.fn(),
              receivingLedgerId: 'led_rent',
              setReceivingLedgerId: vi.fn(),
              setVisualAmountRupees: vi.fn(),
              openMasterModal: vi.fn(),
              voucherDate: '2026-03-31'
            } as any}
          />
          <input id="voucher-narration-input" />
        </div>
      );
    };

    render(<SimpleHarness />);
    expect(screen.getByText('Simple Payment')).toBeTruthy();
    expect(screen.getByText('Paid From (Cash / Bank Account)')).toBeTruthy();
    expect(screen.queryByText(/Debit Accounts/i)).toBeNull();

    // Add a 2nd expense line (Staff Tea ₹450) -> Cash Credit automatically sums to ₹1,950!
    fireEvent.click(screen.getByRole('button', { name: /Add Line/i }));
    const amtInputs = screen.getAllByPlaceholderText('Amount ₹') as HTMLInputElement[];
    expect(amtInputs).toHaveLength(2);
    fireEvent.change(amtInputs[1], { target: { value: '450' } });

    const totalDr = latestEntries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = latestEntries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(totalDr).toBe(195000);
    expect(totalCr).toBe(195000);

    // Enter on last amount moves straight to Narration
    fireEvent.keyDown(amtInputs[1], { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-narration-input');
  });

  it('detects split multi-bank entries accurately so they fall back cleanly to 2-side split mode', () => {
    expect(supportsSimpleSingleEntry('Payment', [
      { id: '1', ledgerId: 'd1', ledgerName: 'Rent', type: 'Dr', amountPaise: 10000 },
      { id: '2', ledgerId: 'd2', ledgerName: 'Tea', type: 'Dr', amountPaise: 2000 },
      { id: '3', ledgerId: 'c1', ledgerName: 'Cash', type: 'Cr', amountPaise: 12000 }
    ])).toBe(true);

    expect(supportsSimpleSingleEntry('Payment', [
      { id: '1', ledgerId: 'd1', ledgerName: 'Rent', type: 'Dr', amountPaise: 10000 },
      { id: '2', ledgerId: 'c1', ledgerName: 'Cash', type: 'Cr', amountPaise: 4000 },
      { id: '3', ledgerId: 'c2', ledgerName: 'HDFC', type: 'Cr', amountPaise: 6000 }
    ])).toBe(false);
  });

  it('renders Item Invoice as a calm 6-column grid by default and reveals HSN/CGST/SGST on HSN & Tax Cols click', () => {
    const form: any = {
      activeType: 'Sales',
      voucherDate: '2026-03-31',
      ledgers: SAMPLE_LEDGERS,
      godowns: [],
      stockItems: [
        { id: 'i1', name: '15wt MB Panel', hsnCode: '940540', unitSymbol: 'PCS', gstRatePercent: 18, currentQty: 10, standardSellingPricePaise: 29500 }
      ],
      isInterState: false,
      isTaxInclusive: false,
      partyLedgerId: 'led_cust',
      setPartyLedgerId: vi.fn(),
      salesLedgerId: '',
      setSalesLedgerId: vi.fn(),
      stockEntries: [
        { id: 'se1', itemId: 'i1', itemName: '15wt MB Panel', hsnCode: '940540', qty: 3, qtyMilli: 3000, unitSymbol: 'PCS', ratePaise: 29500, amountPaise: 88500, gstRatePercent: 18, cgstPaise: 7965, sgstPaise: 7965, igstPaise: 0, totalPaise: 104430 }
      ],
      entries: [],
      billReferences: [],
      openMasterModal: vi.fn(),
      handleAddStockItem: vi.fn(),
      handleUpdateStockEntry: vi.fn(),
      handleRemoveStockEntry: vi.fn(),
      handleSave: vi.fn()
    };

    render(<VoucherStockGrid form={form} />);

    // Calm 6-col Tally columns visible; detailed HSN / CGST / SGST / Taxable hidden initially
    expect(screen.getByText('Item Description')).toBeTruthy();
    expect(screen.getByText('Amount (₹)')).toBeTruthy();
    expect(screen.queryByText('HSN')).toBeNull();
    expect(screen.queryByText('CGST (₹)')).toBeNull();
    expect(screen.queryByText('SGST (₹)')).toBeNull();

    // Clicking "HSN & Tax Cols" toggles row-by-row breakdown columns back on
    fireEvent.click(screen.getByRole('button', { name: 'HSN & Tax Cols' }));
    expect(screen.getByText('HSN')).toBeTruthy();
    expect(screen.getByText('CGST (₹)')).toBeTruthy();
    expect(screen.getByText('SGST (₹)')).toBeTruthy();
  });

  it('shows Double Entry (Dr/Cr) toggle on Payment and preserves Table View on Journal', () => {
    const baseForm: any = {
      activeCompany: { name: 'M.S.AGENCIES' },
      activeType: 'Payment',
      changeVoucherType: vi.fn(),
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      invoiceMode: 'item',
      setInvoiceMode: vi.fn(),
      voucherNumber: 'PMT-1',
      setVoucherNumber: vi.fn(),
      voucherDate: '2026-03-31',
      setVoucherDate: vi.fn(),
      referenceNo: '',
      setReferenceNo: vi.fn(),
      instrumentType: 'Cash',
      setInstrumentType: vi.fn(),
      isOptional: false,
      setIsOptional: vi.fn(),
      isPostDated: false,
      setIsPostDated: vi.fn(),
      isInterState: false,
      isTaxInclusive: false,
      setIsTaxInclusive: vi.fn(),
      isReverseCharge: false,
      setIsReverseCharge: vi.fn(),
      onClose: vi.fn()
    };

    const { rerender } = render(<VoucherHeader form={baseForm} />);
    expect(screen.getByRole('button', { name: 'Double Entry (Dr/Cr)' })).toBeTruthy();

    rerender(<VoucherHeader form={{ ...baseForm, activeType: 'Journal' }} />);
    expect(screen.getByRole('button', { name: 'Table View' })).toBeTruthy();
  });
});
