// @vitest-environment jsdom
import React, { useState } from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { VoucherVisualGrid } from '../src/components/vouchers/VoucherVisualGrid';
import { VoucherLedgerGrid } from '../src/components/vouchers/VoucherLedgerGrid';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { VoucherPartyCard } from '../src/components/vouchers/VoucherPartyCard';
import { AccountingVoucherBody } from '../src/components/print/AccountingVoucherBody';
import { Form26QAnd16ASection } from '../src/components/tax/Form26QAnd16ASection';
import { LanguageProvider, useTranslation } from '../src/i18n/LanguageContext';
import { loadAppearanceSettings } from '../src/services/appSettingsService';
import { taxService } from '../src/services/taxService';
import {
  sortEntriesDebitFirst,
  insertEntryMaintainingDebitFirst,
  hasCreditBeforeDebit,
  flipEntrySideAt,
  autoBalanceLedgerRow
} from '../src/components/vouchers/voucherGridHelpers';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import type { Voucher, VoucherEntry } from '../src/types';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    groups: [
      { id: 'grp_cash', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_bank', name: 'Bank Accounts', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false },
      { id: 'grp_debt', name: 'Sundry Debtors', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_cred', name: 'Sundry Creditors', nature: 'Liability', affectsGrossProfit: false }
    ],
    pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: true }
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (window as any).lekhaDb;
});

const SAMPLE_LEDGERS: any[] = [
  { id: 'led_cash', name: 'Cash', localName: 'ನಗದು', groupId: 'grp_cash', groupName: 'Cash-in-Hand', isBankOrCash: true },
  { id: 'led_hdfc', name: 'HDFC Bank', localName: 'ಎಚ್‌ಡಿಎಫ್‌ಸಿ ಬ್ಯಾಂಕ್', groupId: 'grp_bank', groupName: 'Bank Accounts', isBankOrCash: true },
  { id: 'led_rent', name: 'Office Rent', localName: 'ಕಚೇರಿ ಬಾಡಿಗೆ', groupId: 'grp_exp', groupName: 'Indirect Expenses', isBankOrCash: false },
  { id: 'led_cust', name: 'Patel Traders', localName: 'ಪಟೇಲ್ ಟ್ರೇಡರ್ಸ್', groupId: 'grp_debt', groupName: 'Sundry Debtors', isBankOrCash: false, state: 'Karnataka' },
  { id: 'led_pur', name: 'Purchases', groupId: 'grp_exp', isBankOrCash: false },
  { id: 'led_cgst', name: 'CGST', groupId: 'grp_cred', isBankOrCash: false },
  { id: 'led_sgst', name: 'SGST', groupId: 'grp_cred', isBankOrCash: false }
];

function expectBefore(first: Element, second: Element) {
  expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

describe('Finalized Vouchers, Keyboard Flow, Split Entries, Fonts & Simplified Tax', () => {
  it('never overwrites an explicitly chosen Dr (By) side inside autoBalanceLedgerRow and sorts Dr before Cr', () => {
    const withDrIntent: VoucherEntry[] = [
      { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 500000 },
      { id: 'd2', ledgerId: 'led_pur', ledgerName: 'Purchases', type: 'Dr', amountPaise: 0 }
    ];
    // When preserveExplicitSide=true (user manually chose Dr), picking a ledger NEVER overwrites it to Cr
    const resDr = autoBalanceLedgerRow(withDrIntent, 1, true);
    expect(resDr[1].type).toBe('Dr');
    expect(resDr[1].amountPaise).toBe(0);

    // When target row IS on balancing 'Cr' side, auto-fills remaining amount
    const withCrRow: VoucherEntry[] = [
      { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 500000 },
      { id: 'c1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 0 }
    ];
    const resCr = autoBalanceLedgerRow(withCrRow, 1);
    expect(resCr[1].type).toBe('Cr');
    expect(resCr[1].amountPaise).toBe(500000);

    expect(flipEntrySideAt(resCr, 1)[1].type).toBe('Dr');
    const inserted = insertEntryMaintainingDebitFirst(resCr, {
      id: 'd_new', ledgerId: 'led_pur', ledgerName: 'Purchases', type: 'Dr', amountPaise: 1000
    });
    expect(inserted.map((e) => e.type)).toEqual(['Dr', 'Dr', 'Cr']);

    const stockRes = recalculateStockVoucherEntries(
      'Purchase',
      [{ id: 'se1', itemId: 'i1', itemName: 'Steel', hsnCode: '7214', qty: 1, unitSymbol: 'Nos', ratePaise: 10000, amountPaise: 10000, gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 11800 }],
      'led_cust',
      false,
      SAMPLE_LEDGERS,
      [],
      'none',
      ''
    );
    expect(stockRes).not.toBeNull();
    expect(hasCreditBeforeDebit(stockRes!.entries)).toBe(false);
    expect(sortEntriesDebitFirst(stockRes!.entries)[0].type).toBe('Dr');
  });

  it('Guided Mode supports multi-line split payments (+ Add Debit / + Add Credit with auto remaining balance)', () => {
    const GuidedSplitHarness: React.FC = () => {
      const [entries, setEntries] = useState<VoucherEntry[]>([
        { id: 'e1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 1000000 },
        { id: 'e2', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 400000 }
      ]);
      const [givingLedgerId, setGivingLedgerId] = useState('led_cash');
      const [receivingLedgerId, setReceivingLedgerId] = useState('led_rent');
      const [visualAmountRupees, setVisualAmountRupees] = useState('10000');

      return (
        <VoucherVisualGrid
          form={{
            ledgers: SAMPLE_LEDGERS,
            activeType: 'Payment',
            openMasterModal: vi.fn(),
            givingLedgerId,
            setGivingLedgerId,
            receivingLedgerId,
            setReceivingLedgerId,
            visualAmountRupees,
            setVisualAmountRupees,
            syncVisualToEntries: vi.fn(),
            entries,
            setEntries
          } as any}
        />
      );
    };

    const { container } = render(<GuidedSplitHarness />);
    expectBefore(screen.getByText('Paid To (Party / Expense)'), screen.getByText('Paid From (Bank / Cash)'));

    // Click '+ Add Credit' to split remaining ₹6,000 into a 2nd Credit account without leaving Guided Mode!
    fireEvent.click(screen.getByRole('button', { name: /Add Credit/i }));
    const crAmounts = container.querySelectorAll('[data-guided-side="Cr"] input[inputmode="decimal"]');
    expect(crAmounts).toHaveLength(2);
    expect((crAmounts[0] as HTMLInputElement).value).toBe('4000');
    expect((crAmounts[1] as HTMLInputElement).value).toBe('6000');

    // Click '+ Add Debit' to add an extra Debit line cleanly too!
    fireEvent.click(screen.getByRole('button', { name: /Add Debit/i }));
    expect(container.querySelectorAll('[data-guided-side="Dr"] input[inputmode="decimal"]')).toHaveLength(2);
  });

  it('routes Enter smoothly in Guided flow: Ref -> Debit -> Debit Amt -> Credit -> Credit Amt -> Narration', () => {
    const form: any = {
      ledgers: SAMPLE_LEDGERS,
      activeType: 'Payment',
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      date: '2026-10-01',
      setDate: vi.fn(),
      voucherNumber: 'PMT-1',
      referenceNo: 'REF-1',
      setReferenceNo: vi.fn(),
      handleTypeChange: vi.fn(),
      openMasterModal: vi.fn(),
      givingLedgerId: 'led_cash',
      setGivingLedgerId: vi.fn(),
      receivingLedgerId: 'led_rent',
      setReceivingLedgerId: vi.fn(),
      visualAmountRupees: '100',
      setVisualAmountRupees: vi.fn(),
      syncVisualToEntries: vi.fn(),
      entries: [],
      voucherDraft: { draft: {} }
    };

    render(
      <div>
        <VoucherHeader form={form} />
        <div id="voucher-body-area">
          <VoucherVisualGrid form={form} />
        </div>
        <input id="voucher-narration-input" />
      </div>
    );

    fireEvent.keyDown(screen.getByPlaceholderText('Cheque / UTR / Ref #'), { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-guided-debit');

    fireEvent.keyDown(document.getElementById('voucher-guided-debit')!, { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-guided-debit-amt-0');

    fireEvent.keyDown(document.getElementById('voucher-guided-debit-amt-0')!, { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-guided-credit');

    fireEvent.keyDown(document.getElementById('voucher-guided-credit')!, { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-guided-credit-amt-0');

    fireEvent.keyDown(document.getElementById('voucher-guided-credit-amt-0')!, { key: 'Enter' });
    expect(document.activeElement?.id).toBe('voucher-narration-input');
  });

  it('Classic Dr/Cr Table flips By<->To on ArrowUp/ArrowDown/Space without leaving cell + Ctrl+D anywhere on row', () => {
    const ClassicHarness: React.FC = () => {
      const [entries, setEntries] = useState<VoucherEntry[]>([
        { id: 'cr1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 50000 },
        { id: 'dr1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 50000 }
      ]);
      return (
        <VoucherLedgerGrid
          form={{
            ledgers: SAMPLE_LEDGERS,
            activeType: 'Journal',
            openMasterModal: vi.fn(),
            entries,
            setEntries,
            handleSave: vi.fn()
          } as any}
        />
      );
    };

    const { container } = render(<ClassicHarness />);
    const col0Row0 = container.querySelector('[data-grid-row="0"][data-grid-col="0"]') as HTMLElement;

    // ArrowDown on By/To flips Cr -> Dr in place without native select menu!
    fireEvent.keyDown(col0Row0, { key: 'ArrowDown' });
    expect(col0Row0.getAttribute('data-side')).toBe('Dr');

    // Space flips Dr -> Cr in place!
    fireEvent.keyDown(col0Row0, { key: ' ' });
    expect(col0Row0.getAttribute('data-side')).toBe('Cr');

    // ArrowUp flips Cr -> Dr in place!
    fireEvent.keyDown(col0Row0, { key: 'ArrowUp' });
    expect(col0Row0.getAttribute('data-side')).toBe('Dr');

    // Ctrl+D from Amount cell flips Dr -> Cr without leaving row!
    const amtRow0 = container.querySelector('input[data-grid-row="0"][data-grid-col="2"]') as HTMLInputElement;
    fireEvent.keyDown(amtRow0, { key: 'd', ctrlKey: true });
    expect(container.querySelector('[data-grid-row="0"][data-grid-col="0"]')?.getAttribute('data-side')).toBe('Cr');

    fireEvent.click(screen.getByRole('button', { name: /Order Dr ↑ Cr ↓/i }));
    const sides = Array.from(container.querySelectorAll('[data-grid-col="0"]')).map((el) => el.getAttribute('data-side'));
    expect(sides).toEqual(['Dr', 'Cr']);

    const mixedVoucher: Voucher = {
      id: 'v1', companyId: 'c1', voucherNumber: 'JRN-1', voucherType: 'Journal', date: '2026-10-01',
      entries: [
        { id: 'c1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 50000 },
        { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 50000 }
      ],
      subtotalPaise: 50000, cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0, roundOffPaise: 0, totalAmountPaise: 50000,
      isCancelled: false, createdAt: '', updatedAt: ''
    };
    const printView = render(
      <AccountingVoucherBody
        voucher={mixedVoucher}
        meta={{ title: 'Journal Voucher', partyLabel: 'Account:', showBillingBlock: false, showEwayBlock: false, showGstCols: false, a4ButtonTitle: '', supportsThermal: false }}
        company={null}
      />
    );
    const printTable = printView.container.querySelector('table')!;
    expectBefore(within(printTable).getByText('Office Rent'), within(printTable).getByText('Cash'));
  });

  it('maps bold weights onto Tiro Kannada without broken NudiParijatha_Bold, keeps TAN blank in Form 26Q, and renders Kannada Party names', async () => {
    const css = fs.readFileSync(path.join(process.cwd(), 'src/i18n/indicFonts.css'), 'utf8');
    expect(css).toContain('font-weight: 500 900;');
    expect(css).toContain("local('NudiUni01e')");
    expect(css).not.toContain("local('NudiParijatha')");

    vi.spyOn(taxService, 'getForm26Q').mockResolvedValue({ rows: [], totalAmountPaise: 0, totalTdsPaise: 0 });
    render(<Form26QAnd16ASection ledgers={SAMPLE_LEDGERS} companyName="Shree Traders" fyLabel="2026-27" onError={vi.fn()} />);
    expect((screen.getByLabelText('Deductor TAN') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Select Deductee Party') as HTMLSelectElement).value).toBe('');

    const setAppSetting = vi.fn().mockResolvedValue({ success: true });
    (window as any).lekhaDb = {
      getAppSettings: vi.fn().mockResolvedValue({ success: true, data: { app_language: 'kn', font_style: 'modern' } }),
      setAppSetting
    };
    const loaded = await loadAppearanceSettings();
    expect(loaded.fontStyle).toBe('classic');

    const Switcher: React.FC = () => {
      const { setLanguagePrefs } = useTranslation();
      return (
        <button type="button" onClick={() => setLanguagePrefs({ language: 'kn', masterLanguageMode: 'match_ui' })}>
          Switch Kannada
        </button>
      );
    };
    render(
      <LanguageProvider>
        <Switcher />
        <VoucherPartyCard
          form={{
            ledgers: SAMPLE_LEDGERS, activeType: 'Sales', partyLedgerId: 'led_cust',
            setPartyLedgerId: vi.fn(), openMasterModal: vi.fn()
          } as any}
        />
      </LanguageProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch Kannada' }));
    await waitFor(() => {
      expect(screen.getByDisplayValue('ಪಟೇಲ್ ಟ್ರೇಡರ್ಸ್')).toBeTruthy();
    });
  });
});
