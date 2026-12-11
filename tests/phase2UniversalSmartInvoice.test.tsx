// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProvider, useApp } from '../src/context/AppContext';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import type { Voucher, VoucherType } from '../src/types';

const TEST_LEDGERS: any[] = [
  { id: 'l_party', companyId: 'c1', name: 'Dr Sanjay', groupId: 'grp_debtors', openingBalancePaise: 0, openingBalanceType: 'Dr', isActive: true },
  { id: 'l_sales', companyId: 'c1', name: 'Sales @ 18%', groupId: 'grp_sales_accounts', openingBalancePaise: 0, openingBalanceType: 'Cr', isActive: true },
  { id: 'l_service', companyId: 'c1', name: 'Consulting Income', groupId: 'grp_ind_inc', openingBalancePaise: 0, openingBalanceType: 'Cr', isActive: true },
  { id: 'l_cgst', companyId: 'c1', name: 'CGST @9%', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Cr', isTaxLedger: true, isActive: true },
  { id: 'l_sgst', companyId: 'c1', name: 'SGST @9%', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Cr', isTaxLedger: true, isActive: true }
];

const ACCOUNTING_ONLY_SALES: Voucher = {
  id: 'v_srv_1',
  companyId: 'c1',
  voucherNumber: 'SRV-1',
  voucherType: 'Sales',
  date: '2026-03-31',
  partyLedgerId: 'l_party',
  partyName: 'Dr Sanjay',
  isInterState: false,
  narration: 'Annual AMC service',
  subtotalPaise: 1000000,
  cgstTotalPaise: 90000,
  sgstTotalPaise: 90000,
  igstTotalPaise: 0,
  roundOffPaise: 0,
  totalAmountPaise: 1180000,
  createdAt: '2026-03-31',
  updatedAt: '2026-03-31',
  entries: [
    { id: 'e1', ledgerId: 'l_party', ledgerName: 'Dr Sanjay', type: 'Dr', amountPaise: 1180000 },
    { id: 'e2', ledgerId: 'l_service', ledgerName: 'Consulting Income', type: 'Cr', amountPaise: 1000000 },
    { id: 'e3', ledgerId: 'l_cgst', ledgerName: 'CGST @9%', type: 'Cr', amountPaise: 90000 },
    { id: 'e4', ledgerId: 'l_sgst', ledgerName: 'SGST @9%', type: 'Cr', amountPaise: 90000 }
  ],
  stockEntries: []
};

beforeEach(() => {
  (window as any).lekhaDb = {
    query: vi.fn(async (q: string) => {
      if (q === 'company:loadAllData') {
        return {
          company: { id: 'c1', name: 'M.S.AGENCIES', state: 'Karnataka', stateCode: '29', financialYearStart: '2025-04-01', financialYearEnd: '2026-03-31', booksBeginningFrom: '2025-04-01', baseCurrencySymbol: '₹' },
          groups: [],
          ledgers: TEST_LEDGERS,
          stockGroups: [],
          categories: [],
          godowns: [],
          units: [],
          stockItems: [],
          vouchers: [ACCOUNTING_ONLY_SALES],
          pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
          auditLogs: []
        };
      }
      return [];
    }),
    getDefaultCompanyPath: vi.fn(async () => ({ success: true, path: 'C:/tmp/ms.lekha' })),
    openCompany: vi.fn(async () => ({ success: true })),
    listCompanies: vi.fn(async () => [{ filePath: 'C:/tmp/ms.lekha', name: 'M.S.AGENCIES' }]),
    getAppSettings: vi.fn(async () => ({ success: true, data: {} })),
    setAppSetting: vi.fn(async () => ({ success: true }))
  };
});

afterEach(() => {
  cleanup();
  delete (window as any).lekhaDb;
  vi.clearAllMocks();
});

const Harness: React.FC = () => {
  const { openVoucherModal } = useApp();
  return (
    <div>
      {(['Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Payment'] as VoucherType[]).map((vt) => (
        <button key={vt} type="button" onClick={() => openVoucherModal(vt)}>
          Open {vt}
        </button>
      ))}
      <button type="button" onClick={() => openVoucherModal('Sales', ACCOUNTING_ONLY_SALES)}>
        Open Existing Service Sales
      </button>
      <VoucherView />
    </div>
  );
};

describe('Phase 2: Universal Smart Invoice Screen & Clean Voucher Header', () => {
  it('hides Item/Accounting/Dr-Cr toggles and type bar across all invoice-class vouchers', async () => {
    render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );
    await waitFor(() => expect((window as any).lekhaDb.query).toHaveBeenCalled());

    for (const vt of ['Sales', 'Purchase', 'Credit Note', 'Debit Note'] as VoucherType[]) {
      fireEvent.click(screen.getByRole('button', { name: `Open ${vt}` }));
      expect(screen.queryByRole('button', { name: 'Item Invoice' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Accounting Invoice' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Dr/Cr' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Contra' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Receipt' })).toBeNull();
    }

    fireEvent.click(screen.getByRole('button', { name: 'Open Payment' }));
    expect(screen.getByRole('button', { name: 'Contra' })).toBeTruthy();
  });

  it('displays existing accounting-only Sales invoice cleanly with a single Alter Voucher button', async () => {
    render(
      <AppProvider>
        <Harness />
      </AppProvider>
    );
    await waitFor(() => expect((window as any).lekhaDb.query).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: 'Open Existing Service Sales' }));
    expect(screen.queryByRole('button', { name: 'Contra' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Item Invoice' })).toBeNull();
    expect(screen.getAllByRole('button', { name: /Alter Voucher \(Ctrl\+E\)/i })).toHaveLength(1);
    expect(screen.getByText('Direct Ledger / Service Lines')).toBeTruthy();
    expect(screen.getByText('Consulting Income')).toBeTruthy();
  });

  it('calculates balanced Dr == Cr entries for service-only invoices (0 stock items) without a zero Sales row', () => {
    const res = recalculateStockVoucherEntries(
      'Sales',
      [],
      'l_party',
      false,
      TEST_LEDGERS,
      [
        {
          id: 'c1',
          ledgerId: 'l_service',
          ledgerName: 'Consulting Income',
          amountPaise: 1000000,
          gstRateBp: 1800,
          taxableFlag: true
        }
      ],
      'none',
      '',
      false,
      undefined,
      'l_sales'
    );

    expect(res).not.toBeNull();
    const totalDr = res!.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = res!.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    expect(totalDr).toBe(1180000);
    expect(totalCr).toBe(1180000);
    expect(res!.entries.some((e) => e.ledgerId === 'l_sales')).toBe(false);
    expect(res!.entries.some((e) => e.ledgerId === 'l_service' && e.amountPaise === 1000000)).toBe(true);
  });
});
