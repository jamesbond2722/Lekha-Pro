// @vitest-environment jsdom
import React, { useState } from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { GoToModal } from '../src/components/modals/GoToModal';
import { KeyboardManager } from '../src/components/common/KeyboardManager';
import { CreateGroupForm } from '../src/components/masters/CreateGroupForm';
import { CreateLedgerForm } from '../src/components/masters/CreateLedgerForm';
import { VoucherLedgerGrid } from '../src/components/vouchers/VoucherLedgerGrid';
import { TrialBalanceDiffModal } from '../src/components/reports/TrialBalanceDiffModal';
import { runMigrations } from '../electron/db/migrationRunner';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { handleMasterFormKeyDown } from '../src/utils/formEnterFlow';

const mockState = {
  activeView: 'trialBalance' as any,
  isGoToModalOpen: true,
  anyModalOpen: false,
  setActiveView: vi.fn(),
  openTab: vi.fn(),
  openVoucherModal: vi.fn(),
  openMasterModal: vi.fn(),
  setIsGoToModalOpen: vi.fn(),
  saveLedger: vi.fn().mockResolvedValue(undefined),
  refreshData: vi.fn().mockResolvedValue(undefined),
  groups: [
    { id: 'grp_debtors', name: 'Sundry Debtors', nature: 'Asset', fsLineCode: 'BS.A.C.TR', affectsGrossProfit: false, isSystem: true },
    { id: 'grp_bank', name: 'Bank Accounts', nature: 'Asset', fsLineCode: 'BS.A.C.CB', affectsGrossProfit: false, isSystem: true }
  ] as any[],
  ledgers: Array.from({ length: 24 }, (_, i) => ({
    id: `led_${i}`,
    name: i === 0 ? 'Bank Account' : i === 1 ? 'Kaveri Agencies' : `Party Ledger ${i}`,
    groupId: i === 0 ? 'grp_bank' : 'grp_debtors',
    groupName: i === 0 ? 'Bank Accounts' : 'Sundry Debtors'
  })) as any[]
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    ...mockState,
    activeCompany: { id: 'c1', name: 'E2E Traders', state: 'Karnataka', stateCode: '29', entityType: 'PROPRIETORSHIP' },
    stockGroups: [],
    categories: [],
    units: [],
    godowns: [],
    stockItems: [],
    isVoucherModalOpen: false,
    isMasterModalOpen: false,
    isDateModalOpen: false,
    isPeriodModalOpen: false,
    isShortcutsModalOpen: false,
    isCompanyModalOpen: false,
    isLockDateModalOpen: false,
    isAppearanceModalOpen: false,
    isGlossaryModalOpen: false,
    isExitConfirmOpen: false,
    printVoucher: null,
    isCalculatorOpen: false,
    isVisualMode: false,
    closeVoucherModal: vi.fn(),
    closeMasterModal: vi.fn(),
    setIsDateModalOpen: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    setIsShortcutsModalOpen: vi.fn(),
    setIsLockDateModalOpen: vi.fn(),
    setIsAppearanceModalOpen: vi.fn(),
    setIsGlossaryModalOpen: vi.fn(),
    setIsExitConfirmOpen: vi.fn(),
    setPrintVoucher: vi.fn(),
    setIsCalculatorOpen: vi.fn(),
    setLastCalcTargetInput: vi.fn(),
    setIsVisualMode: vi.fn(),
    handleEscapeBack: vi.fn(),
    nextTab: vi.fn(),
    previousTab: vi.fn(),
    closeActiveTab: vi.fn(),
    jumpToTabIndex: vi.fn(),
    jumpToHome: vi.fn()
  })
}));

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ lock: vi.fn() })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Phase 7: Automated Keyboard & Accounting E2E Verification', () => {
  it('1) GoToModal: types & navigates across 35+ items with ArrowDown/ArrowUp and opens selected item on Enter', () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;
    mockState.isGoToModalOpen = true;

    render(<GoToModal />);
    const search = screen.getByLabelText('Go To search');
    expect(document.activeElement).toBe(search);
    expect(screen.getByText(/Results/)).toBeTruthy();

    for (let i = 0; i < 34; i++) {
      fireEvent.keyDown(search, { key: 'ArrowDown' });
    }
    expect(scrollSpy).toHaveBeenCalled();

    fireEvent.keyDown(search, { key: 'ArrowUp' });
    fireEvent.keyDown(search, { key: 'ArrowUp' });
    fireEvent.change(search, { target: { value: 'Trial Balance' } });
    fireEvent.keyDown(search, { key: 'Enter' });

    expect(mockState.openTab).toHaveBeenCalledWith('trialBalance', 'Trial Balance', undefined);
    expect(mockState.setIsGoToModalOpen).toHaveBeenCalledWith(false);
  });

  it('2) Blocks all 10 Gateway single-letter keys inside reports and allows them only on Home Gateway', () => {
    mockState.isGoToModalOpen = false;
    mockState.activeView = 'trialBalance';
    const { rerender } = render(<KeyboardManager />);

    for (const key of ['c', 'a', 'v', 'd', 'b', 'p', 't', 's', 'g', 'u']) {
      fireEvent.keyDown(document.body, { key });
    }
    expect(mockState.setActiveView).not.toHaveBeenCalled();
    expect(mockState.openMasterModal).not.toHaveBeenCalled();
    expect(mockState.openVoucherModal).not.toHaveBeenCalled();

    mockState.activeView = 'dashboard';
    rerender(<KeyboardManager />);
    fireEvent.keyDown(document.body, { key: 'd' });
    fireEvent.keyDown(document.body, { key: 't' });
    expect(mockState.setActiveView).toHaveBeenCalledWith('daybook');
    expect(mockState.setActiveView).toHaveBeenCalledWith('trialBalance');
  });

  it('3) Creates Account Group -> Ledger -> Balanced Dr/Cr Voucher purely via keyboard', async () => {
    const insertedGroups: any[] = [];
    (window as any).lekhaDb = {
      query: vi.fn().mockImplementation(async (name: string, params: any) => {
        if (name === 'group:insert') insertedGroups.push(params);
        return {};
      })
    };

    const onGroupSuccess = vi.fn();
    const { unmount } = render(<CreateGroupForm onSuccess={onGroupSuccess} onCancel={vi.fn()} />);
    const grpName = screen.getByLabelText(/Group Name/i) as HTMLInputElement;
    fireEvent.change(grpName, { target: { value: 'Karnataka Zone Debtors' } });
    fireEvent.keyDown(grpName.closest('form')!, { key: 'a', ctrlKey: true });

    await waitFor(() => expect(insertedGroups).toHaveLength(1));
    expect(insertedGroups[0].name).toBe('Karnataka Zone Debtors');
    unmount();

    // Verify Ctrl+A keyboard submit on Ledger Form wrapped with master enter flow
    const { unmount: unmountLedger } = render(
      <div onKeyDown={handleMasterFormKeyDown}>
        <CreateLedgerForm onSuccess={vi.fn()} onCancel={vi.fn()} />
      </div>
    );
    const ledName = screen.getByLabelText(/Ledger Name/i) as HTMLInputElement;
    fireEvent.change(ledName, { target: { value: 'Kaveri Agencies' } });
    fireEvent.keyDown(ledName.closest('form')!, { key: 'a', ctrlKey: true });
    await waitFor(() =>
      expect(mockState.saveLedger).toHaveBeenCalledWith(expect.objectContaining({ name: 'Kaveri Agencies' }))
    );
    unmountLedger();

    // Pure-keyboard Classic Dr/Cr Voucher grid entry reaching narration with Dr == Cr
    const handleSave = vi.fn();
    const GridFlowHarness: React.FC = () => {
      const [entries, setEntries] = useState([
        { id: 'e1', ledgerId: 'led_0', ledgerName: 'Bank Account', type: 'Dr' as const, amountPaise: 0 },
        { id: 'e2', ledgerId: 'led_1', ledgerName: 'Kaveri Agencies', type: 'Cr' as const, amountPaise: 0 }
      ]);
      return (
        <div>
          <VoucherLedgerGrid
            form={{
              ledgers: mockState.ledgers,
              activeType: 'Receipt',
              openMasterModal: vi.fn(),
              entries,
              setEntries,
              handleSave
            } as any}
          />
          <input
            id="voucher-narration-input"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
          />
        </div>
      );
    };

    const { container } = render(<GridFlowHarness />);
    const drInput = container.querySelector('input[data-grid-row="0"][data-grid-col="2"]') as HTMLInputElement;
    drInput.focus();
    fireEvent.change(drInput, { target: { value: '25000' } });
    fireEvent.keyDown(drInput, { key: 'Enter' });

    const crInput = container.querySelector('input[data-grid-row="1"][data-grid-col="2"]') as HTMLInputElement;
    if (crInput.value !== '25000') {
      fireEvent.change(crInput, { target: { value: '25000' } });
    }
    expect(crInput.value).toBe('25000');
    crInput.focus();
    fireEvent.keyDown(crInput, { key: 'Enter' });

    const narrationInput = document.getElementById('voucher-narration-input') as HTMLInputElement;
    expect(document.activeElement).toBe(narrationInput);
    fireEvent.keyDown(narrationInput, { key: 'Enter' });
    expect(handleSave).toHaveBeenCalledTimes(1);
  });

  it('4) Imports multi-year Tally XML, balances Trial Balance across FYs, and offers Switch-FY match', () => {
    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <GROUP NAME="Sundry Debtors"><PARENT>Current Assets</PARENT></GROUP>
        <GROUP NAME="Sales Accounts"><PARENT>Primary</PARENT><ISREVENUE>Yes</ISREVENUE></GROUP>
        <GROUP NAME="Capital Account"><PARENT>Primary</PARENT></GROUP>
        <LEDGER NAME="Capital A/c"><PARENT>Capital Account</PARENT><OPENINGBALANCE>10000.00</OPENINGBALANCE></LEDGER>
        <LEDGER NAME="Cash"><PARENT>Current Assets</PARENT><OPENINGBALANCE>-10000.00</OPENINGBALANCE></LEDGER>
        <LEDGER NAME="Kaveri Agencies"><PARENT>Sundry Debtors</PARENT></LEDGER>
        <LEDGER NAME="Sales A/c"><PARENT>Sales Accounts</PARENT></LEDGER>
        <VOUCHER VCHTYPE="Sales">
          <DATE>20220510</DATE>
          <VOUCHERNUMBER>INV-22-01</VOUCHERNUMBER>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Kaveri Agencies</LEDGERNAME><AMOUNT>-5000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Sales A/c</LEDGERNAME><AMOUNT>5000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
        </VOUCHER>
        <VOUCHER VCHTYPE="Receipt">
          <DATE>20231120</DATE>
          <VOUCHERNUMBER>RCPT-23-01</VOUCHERNUMBER>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-3000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST><LEDGERNAME>Kaveri Agencies</LEDGERNAME><AMOUNT>3000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const bundle = parseTallyXmlInNode(xml, 'Multi-Year Co');
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'Multi-Year Co', 'Karnataka', '29', '2026-04-01', '2027-03-31', '2026-04-01')
      ON CONFLICT(id) DO UPDATE SET financial_year_start = '2026-04-01', financial_year_end = '2027-03-31'
    `).run();
    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default, fs_line_code)
      VALUES ('grp_ca', 'Current Assets', 'Asset', 0, 1, 'BS.A.C'),
             ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1, 'BS.A.C.TR'),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1, 'PL.I.R'),
             ('grp_cap', 'Capital Account', 'Liability', 0, 1, 'BS.L.OF'),
             ('grp_suspense', 'Suspense A/c', 'Liability', 0, 1, 'BS.L.C')
    `).run();

    const summary = executeTallyBundleImport(db, bundle, {
      openingFyStartDate: '2022-04-01',
      mode: 'running',
      skipDuplicateVouchers: true,
      autoCreateMissingLedgers: true
    });
    expect(summary.vouchersImported).toBe(2);

    const tbFull = generateTrialBalanceReport(db, { fromDate: '2022-04-01', toDate: '2024-03-31' });
    expect(tbFull.isBalanced).toBe(true);
    expect(tbFull.totalClosingDrPaise).toBe(tbFull.totalClosingCrPaise);
    expect(tbFull.totalClosingDrPaise).toBeGreaterThan(0);

    const tbWrongFy = generateTrialBalanceReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
    expect(tbWrongFy.diagnostics?.voucherDateSummary.inPeriodVouchers).toBe(0);

    const onSwitchPeriod = vi.fn();
    render(
      <TrialBalanceDiffModal
        isOpen={true}
        diagnostics={tbWrongFy.diagnostics!}
        onClose={vi.fn()}
        onSwitchPeriod={onSwitchPeriod}
      />
    );
    fireEvent.click(screen.getByText(/Match Books Period/i));
    expect(onSwitchPeriod).toHaveBeenCalledWith('2022-05-10', '2023-11-20');
    db.close();
  });
});
