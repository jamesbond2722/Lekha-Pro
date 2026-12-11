// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import { AppProvider, useApp } from '../src/context/AppContext';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';
import { VoucherStockGrid } from '../src/components/vouchers/VoucherStockGrid';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { postVoucher } from '../electron/engine/postVoucher';
import { createCostCategory, createCostCentre } from '../electron/engine/vouchers/costCentreEngine';
import type { Voucher } from '../src/types';

const LEDGERS = [
  { id: 'l_party', companyId: 'c1', name: 'Dr Sanjay', groupId: 'grp_debtors', openingBalancePaise: 0, openingBalanceType: 'Dr' as const, isActive: true },
  { id: 'l_sales', companyId: 'c1', name: 'GST STATE SAIES @18%', groupId: 'grp_sales_accounts', openingBalancePaise: 0, openingBalanceType: 'Cr' as const, isActive: true },
  { id: 'l_cgst', companyId: 'c1', name: 'CGST @9%', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Cr' as const, isTaxLedger: true, isActive: true },
  { id: 'l_sgst', companyId: 'c1', name: 'SGST@9%', groupId: 'grp_duties', openingBalancePaise: 0, openingBalanceType: 'Cr' as const, isTaxLedger: true, isActive: true },
  { id: 'l_ro', companyId: 'c1', name: 'Round Off', groupId: 'grp_ind_exp', openingBalancePaise: 0, openingBalanceType: 'Dr' as const, isActive: true }
];

function makeVoucher1601(): Voucher {
  return {
    id: 'v_1601',
    companyId: 'c1',
    voucherNumber: '1601',
    voucherType: 'Sales',
    date: '2026-03-31',
    partyLedgerId: 'l_party',
    partyName: 'Dr Sanjay',
    isInterState: false,
    narration: '',
    subtotalPaise: 1314500,
    cgstTotalPaise: 118305,
    sgstTotalPaise: 118305,
    igstTotalPaise: 0,
    roundOffPaise: -10,
    totalAmountPaise: 1551100,
    createdAt: '2026-03-31',
    updatedAt: '2026-03-31',
    entries: [
      { id: 'e1', ledgerId: 'l_party', ledgerName: 'Dr Sanjay', type: 'Dr', amountPaise: 1551100 },
      { id: 'e2', ledgerId: 'l_ro', ledgerName: 'Round Off', type: 'Dr', amountPaise: 10 },
      { id: 'e3', ledgerId: 'l_sales', ledgerName: 'GST STATE SAIES @18%', type: 'Cr', amountPaise: 1314500 },
      { id: 'e4', ledgerId: 'l_cgst', ledgerName: 'CGST @9%', type: 'Cr', amountPaise: 118305 },
      { id: 'e5', ledgerId: 'l_sgst', ledgerName: 'SGST@9%', type: 'Cr', amountPaise: 118305 }
    ],
    stockEntries: [
      {
        id: 's1',
        itemId: 'i1',
        itemName: 'Cpvc Gum 100ml',
        hsnCode: '35061000',
        qty: 5,
        qtyMilli: 5000,
        unitSymbol: 'PCS',
        ratePaise: 15500,
        amountPaise: 77500,
        gstRatePercent: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalPaise: 77500
      },
      {
        id: 's2',
        itemId: 'i2',
        itemName: '1inch Wt Pipe S.D.',
        hsnCode: '39172310',
        qty: 100,
        qtyMilli: 100000,
        unitSymbol: 'PCS',
        ratePaise: 12370,
        amountPaise: 1237000,
        gstRatePercent: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalPaise: 1237000
      }
    ]
  };
}

beforeEach(() => {
  (window as any).lekhaDb = {
    query: vi.fn(async (q: string) => {
      if (q === 'company:loadAllData') {
        return {
          company: { id: 'c1', name: 'M.S.AGENCIES', state: 'Karnataka', stateCode: '29', financialYearStart: '2025-04-01', financialYearEnd: '2026-03-31', booksBeginningFrom: '2025-04-01', baseCurrencySymbol: '₹' },
          groups: [],
          ledgers: LEDGERS,
          stockGroups: [],
          categories: [],
          godowns: [],
          units: [],
          stockItems: [],
          vouchers: [makeVoucher1601()],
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

const Harness1601: React.FC = () => {
  const { openVoucherModal, voucherDraft } = useApp();
  return (
    <div>
      <button type="button" onClick={() => openVoucherModal('Sales', makeVoucher1601())}>
        Open 1601
      </button>
      <div data-testid="dirty-flag">{String(voucherDraft.draft.isDirty)}</div>
      <div data-testid="display-flag">{String(voucherDraft.draft.isDisplayMode)}</div>
      <VoucherView />
    </div>
  );
};

describe('Phase 32: Voucher Integrity, Read-Only Safety & Net Total vs Round-Off', () => {
  it('opens Voucher 1601 safely in Read-Only mode with zero dirty flag, locked header controls, and Bill Net matching ₹15,511.00', async () => {
    render(
      <AppProvider>
        <Harness1601 />
      </AppProvider>
    );

    await waitFor(() => expect((window as any).lekhaDb.query).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Open 1601' }));
    expect(screen.getByTestId('display-flag').textContent).toBe('true');
    expect(screen.getByTestId('dirty-flag').textContent).toBe('false');

    const numInput = document.getElementById('voucher-number-input') as HTMLInputElement;
    expect(numInput.disabled).toBe(true);
    expect(screen.getByText(/Bill Net: ₹15,511\.00 · Balanced: Dr ₹15,511\.10 = Cr ₹15,511\.10/i)).toBeTruthy();
    expect(screen.getByText(/Rupees Fifteen Thousand Five Hundred Eleven Only/i)).toBeTruthy();
  });

  it('shows unambiguous Detailed Tax Cols label instead of misleading Simple 6-Col when 11 columns are shown', async () => {
    const mockForm: any = {
      activeType: 'Sales',
      voucherDate: '2026-03-31',
      godowns: [],
      stockItems: [],
      openMasterModal: vi.fn(),
      isInterState: false,
      isTaxInclusive: false,
      isDisplayMode: false,
      stockEntries: makeVoucher1601().stockEntries,
      entries: makeVoucher1601().entries,
      ledgers: LEDGERS,
      groups: [],
      billReferences: [],
      charges: [],
      roundOffPaise: -10,
      handleAddStockItem: vi.fn(),
      handleUpdateStockEntry: vi.fn(),
      handleRemoveStockEntry: vi.fn(),
      handleSave: vi.fn(),
      setPartyLedgerId: vi.fn(),
      setIsInterState: vi.fn(),
      setSalesLedgerId: vi.fn()
    };

    render(
      <AppProvider>
        <VoucherStockGrid form={mockForm} />
      </AppProvider>
    );
    await waitFor(() => expect((window as any).lekhaDb.query).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /HSN & Tax Cols/i }));
    expect(screen.getByRole('button', { name: /Detailed Tax Cols \(Click for 6-Col\)/i })).toBeTruthy();
  });

  it('renders Bill Net cleanly inside VoucherFooter with negative Round-Off', () => {
    const form: any = {
      activeType: 'Sales',
      partyLedgerId: 'l_party',
      entries: makeVoucher1601().entries,
      stockEntries: makeVoucher1601().stockEntries,
      narration: '',
      setNarration: vi.fn(),
      lastSameTypeNarration: '',
      validation: { isBalanced: true, totalDrPaise: 1551110, totalCrPaise: 1551110, diffPaise: 0 },
      handleSave: vi.fn(),
      onClose: vi.fn(),
      ledgers: LEDGERS,
      voucherDraft: { draft: { editingVoucherId: 'v_1601' } }
    };

    render(<VoucherFooter form={form} />);
    expect(screen.getByText(/Rupees Fifteen Thousand Five Hundred Eleven Only/i)).toBeTruthy();
    expect(screen.getByText(/Bill Net: ₹15,511\.00/i)).toBeTruthy();
  });

  it('updates manual voucherNumber cleanly and prevents orphaned cost_centre_allocations on edit', () => {
    const testDir = path.resolve(__dirname, '../temp_test_phase32_db');
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    try {
      openCompanyDatabase(path.join(testDir, 'p32.lekha'), path.resolve(process.cwd(), 'electron/migrations'));
      const db = getCompanyDb();
      db.prepare(`
        INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default) VALUES
          ('grp_cash', 'Cash-in-Hand', 'Asset', 0, 1),
          ('grp_sales_accounts', 'Sales Accounts', 'Income', 1, 1);
      `).run();
      db.prepare(`
        INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_active) VALUES
          ('l_cash', 'Cash', 'grp_cash', 0, 'Dr', 1, 1),
          ('l_sales', 'Sales A/c', 'grp_sales_accounts', 0, 'Cr', 0, 1);
      `).run();
      const cat = createCostCategory(db, { name: 'Depts' });
      const cc = createCostCentre(db, { categoryId: cat.id, name: 'Branch A', kind: 'branch' });

      const first = postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: 'S-101',
        preserveRequestedNumber: true,
        date: '2025-06-01',
        totalPaise: 10000,
        entries: [
          { ledgerId: 'l_cash', type: 'Dr', amountPaise: 10000 },
          { ledgerId: 'l_sales', type: 'Cr', amountPaise: 10000 }
        ],
        costCentres: [{ entryIndex: 1, costCentreId: cc.id, amountPaise: 10000 }]
      });
      expect(first.success).toBe(true);

      const updated = postVoucher(db, {
        id: first.voucherId,
        voucherType: 'Sales',
        voucherNumber: 'S-101-REV',
        preserveRequestedNumber: true,
        date: '2025-06-01',
        totalPaise: 12000,
        entries: [
          { ledgerId: 'l_cash', type: 'Dr', amountPaise: 12000 },
          { ledgerId: 'l_sales', type: 'Cr', amountPaise: 12000 }
        ],
        costCentres: [{ entryIndex: 1, costCentreId: cc.id, amountPaise: 12000 }]
      });
      expect(updated.success).toBe(true);

      const row = db.prepare('SELECT voucher_number FROM vouchers WHERE id = ?').get(first.voucherId) as { voucher_number: string };
      expect(row.voucher_number).toBe('S-101-REV');
      const ccRows = db.prepare('SELECT COUNT(*) as cnt FROM voucher_entry_costcentres').get() as { cnt: number };
      expect(ccRows.cnt).toBe(1);
    } finally {
      closeCompanyDatabase();
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    }
  });
});
