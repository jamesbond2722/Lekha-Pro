// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import {
  deleteGroupQuery,
  getGroupSummaryTreeQuery,
  insertGroupQuery,
  updateGroupQuery
} from '../electron/db/queries/groupQueries';
import { getGroupImpactQuery, getStatementLinesForMappingQuery } from '../electron/db/queries/groupHierarchyHelper';
import {
  generateBalanceSheetReport,
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport,
  generateProfitAndLossReport
} from '../electron/engine/reports';
import { CreateGroupForm } from '../src/components/masters/CreateGroupForm';
import { GroupSummaryView } from '../src/components/masters/GroupSummaryView';
import { MastersGroupsTable } from '../src/components/masters/MastersTables';
import { CreateLedgerForm } from '../src/components/masters/CreateLedgerForm';

const mockGroupsState: any[] = [
  { id: 'grp_ca', name: 'Current Assets', parentGroupId: null, nature: 'Asset', fsLineCode: 'BS.A.C.OTH', affectsGrossProfit: false, isSystem: true },
  { id: 'grp_sd', name: 'Sundry Debtors', parentGroupId: 'grp_ca', nature: 'Asset', fsLineCode: 'BS.A.C.TR', affectsGrossProfit: false, isSystem: true },
  { id: 'grp_south', name: 'South Zone Debtors', parentGroupId: 'grp_sd', nature: 'Asset', fsLineCode: 'BS.A.C.TR', affectsGrossProfit: false, isSystem: false },
  { id: 'grp_sales', name: 'Sales Accounts', parentGroupId: null, nature: 'Income', fsLineCode: 'PL.I.REV', affectsGrossProfit: true, isSystem: true }
];

const mockRefreshData = vi.fn().mockResolvedValue(undefined);
const mockSaveLedger = vi.fn().mockResolvedValue(undefined);

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Flexible Co', state: 'Maharashtra', stateCode: '27' },
    groups: mockGroupsState,
    refreshData: mockRefreshData,
    saveLedger: mockSaveLedger
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

function setupDb() {
  const db = new Database(':memory:') as unknown as SqliteDatabase;
  runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
  db.prepare(`
    INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
    VALUES ('current', 'Flex Co', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
  `).run();
  db.prepare(`
    INSERT INTO entity_profile (id, entity_type, business_type, icai_level, gst_scheme, statement_format, partner_interest_placement, created_at, updated_at)
    VALUES ('current', 'PROPRIETORSHIP', 'TRADING', 'LEVEL_IV', 'REGULAR', 'ICAI_NCE', 'APPROPRIATION', datetime('now'), datetime('now'))
  `).run();
  db.prepare(`INSERT OR IGNORE INTO fs_formats (format_code, name, version, created_at) VALUES ('ICAI_NCE', 'ICAI NCE', '1.0', datetime('now'))`).run();
  db.prepare(`
    INSERT INTO fs_lines (id, format_code, line_code, label, parent_line_code, section, sort_order, formula) VALUES
      ('f1', 'ICAI_NCE', 'BS.L.OF', 'I Owners Funds', NULL, 'BS_LIABILITY', 1, 'BS.L.OF.CAP + BS.L.OF.RES'),
      ('f2', 'ICAI_NCE', 'BS.L.OF.CAP', '(a) Capital', 'BS.L.OF', 'BS_LIABILITY', 2, NULL),
      ('f3', 'ICAI_NCE', 'BS.L.OF.RES', '(b) Reserves', 'BS.L.OF', 'BS_LIABILITY', 3, NULL),
      ('f4', 'ICAI_NCE', 'BS.L.C.OTH', '(c) Other current liabilities', NULL, 'BS_LIABILITY', 4, NULL),
      ('f5', 'ICAI_NCE', 'BS.L.TOT', 'TOTAL LIABILITIES', NULL, 'BS_LIABILITY', 9, 'BS.L.OF + BS.L.C.OTH'),
      ('f6', 'ICAI_NCE', 'BS.A.NC.PPE', '(a) Property plant & equipment', NULL, 'BS_ASSET', 10, NULL),
      ('f7', 'ICAI_NCE', 'BS.A.C.TR', '(c) Trade receivables', NULL, 'BS_ASSET', 11, NULL),
      ('f8', 'ICAI_NCE', 'BS.A.C.CASH', '(d) Cash & bank', NULL, 'BS_ASSET', 12, NULL),
      ('f9', 'ICAI_NCE', 'BS.A.C.STK', '(b) Inventories', NULL, 'BS_ASSET', 13, NULL),
      ('f10', 'ICAI_NCE', 'BS.A.C.OTH', '(f) Other current assets', NULL, 'BS_ASSET', 14, NULL),
      ('f11', 'ICAI_NCE', 'BS.A.TOT', 'TOTAL ASSETS', NULL, 'BS_ASSET', 19, 'BS.A.NC.PPE + BS.A.C.TR + BS.A.C.CASH + BS.A.C.STK + BS.A.C.OTH'),
      ('f12', 'ICAI_NCE', 'PL.I.REV', 'I Revenue', NULL, 'PL_INCOME', 20, NULL),
      ('f13', 'ICAI_NCE', 'PL.II.OI', 'II Other income', NULL, 'PL_INCOME', 21, NULL),
      ('f14', 'ICAI_NCE', 'PL.III.TOT', 'III Total income', NULL, 'PL_INCOME', 22, 'PL.I.REV + PL.II.OI'),
      ('f15', 'ICAI_NCE', 'PL.IV.COGS', 'IV(a) COGS', NULL, 'PL_EXPENSE', 23, NULL),
      ('f16', 'ICAI_NCE', 'PL.IV.EMP', 'IV(b) Employee benefits', NULL, 'PL_EXPENSE', 24, NULL),
      ('f17', 'ICAI_NCE', 'PL.IV.DEP', 'IV(c) Depreciation', NULL, 'PL_EXPENSE', 25, NULL),
      ('f18', 'ICAI_NCE', 'PL.IV.FIN', 'IV(d) Finance costs', NULL, 'PL_EXPENSE', 26, NULL),
      ('f19', 'ICAI_NCE', 'PL.IV.OTH', 'IV(e) Other expenses', NULL, 'PL_EXPENSE', 27, NULL),
      ('f20', 'ICAI_NCE', 'PL.IV.TOT', 'Total expenses', NULL, 'PL_EXPENSE', 28, 'PL.IV.COGS + PL.IV.EMP + PL.IV.DEP + PL.IV.FIN + PL.IV.OTH'),
      ('f21', 'ICAI_NCE', 'PL.XV', 'XV Profit for period', NULL, 'PL_APPROPRIATION', 29, 'PL.III.TOT - PL.IV.TOT')
  `).run();

  db.prepare(`
    INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_system, fs_line_code) VALUES
      ('grp_capital_account', 'Capital Account', NULL, 'Liability', 0, 1, 'BS.L.OF.CAP'),
      ('grp_current_assets', 'Current Assets', NULL, 'Asset', 0, 1, 'BS.A.C.OTH'),
      ('grp_sundry_debtors', 'Sundry Debtors', 'grp_current_assets', 'Asset', 0, 1, 'BS.A.C.TR'),
      ('grp_fixed_assets', 'Fixed Assets', NULL, 'Asset', 0, 1, 'BS.A.NC.PPE'),
      ('grp_cash_in_hand', 'Cash-in-Hand', 'grp_current_assets', 'Asset', 0, 1, 'BS.A.C.CASH'),
      ('grp_sales_accounts', 'Sales Accounts', NULL, 'Income', 1, 1, 'PL.I.REV'),
      ('grp_indirect_expenses', 'Indirect Expenses', NULL, 'Expense', 0, 1, 'PL.IV.OTH')
  `).run();
  return db;
}

describe('Phase 4: Unrestricted Groups, Primary Creation & Flexible Re-Parenting', () => {
  it('supports Primary group creation, built-in rename/re-parent, circular check, cascading children & mapping-driven reports', () => {
    const db = setupDb();
    try {
      // 1. Primary custom group creation + statement lines query
      const lines = getStatementLinesForMappingQuery(db);
      expect(lines.some((l) => l.lineCode === 'PL.IV.EMP' && l.nature === 'Expense')).toBe(true);

      const empPrimary = insertGroupQuery(db, {
        id: 'grp_emp_custom',
        name: 'Team Welfare Fund',
        parent_group_id: null,
        nature: 'Expense',
        affects_gross_profit: false,
        fs_line_code: 'PL.IV.EMP'
      });
      expect(empPrimary.parent_group_id).toBeNull();
      expect(empPrimary.fs_line_code).toBe('PL.IV.EMP');

      // 2. Rename built-in system groups + verify Reports follow fs_line_code rather than old English names
      const renamedDebtors = updateGroupQuery(db, { id: 'grp_sundry_debtors', name: 'Trade Customers' });
      expect(renamedDebtors.name).toBe('Trade Customers');
      updateGroupQuery(db, { id: 'grp_fixed_assets', name: 'Plant & Equipment' });
      updateGroupQuery(db, { id: 'grp_sales_accounts', name: 'Operating Revenue' });

      const subDebtors = insertGroupQuery(db, {
        id: 'grp_west_cust',
        name: 'West Zone Clients',
        parent_group_id: 'grp_sundry_debtors',
        nature: 'Asset'
      });
      expect(subDebtors.fs_line_code).toBe('BS.A.C.TR');

      db.prepare(`
        INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES
          ('l_cap', 'Owner Equity', 'grp_capital_account', 50000, 'Cr'),
          ('l_mach', 'CNC Lathe', 'grp_fixed_assets', 30000, 'Dr'),
          ('l_cash', 'Petty Cash', 'grp_cash_in_hand', 20000, 'Dr'),
          ('l_cust', 'Pune Motors', 'grp_west_cust', 0, 'Dr'),
          ('l_rev', 'Service Turnover', 'grp_sales_accounts', 0, 'Cr'),
          ('l_uniform', 'Uniform Allowance', 'grp_emp_custom', 0, 'Dr')
      `).run();

      postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: 'S-1',
        date: '2026-05-01',
        entries: [
          { ledgerId: 'l_cust', type: 'Dr', amountPaise: 40000 },
          { ledgerId: 'l_rev', type: 'Cr', amountPaise: 40000 }
        ]
      });
      postVoucher(db, {
        voucherType: 'Payment',
        voucherNumber: 'P-1',
        date: '2026-05-02',
        entries: [
          { ledgerId: 'l_uniform', type: 'Dr', amountPaise: 10000 },
          { ledgerId: 'l_cash', type: 'Cr', amountPaise: 10000 }
        ]
      });

      const bs = generateBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(bs.isBalanced).toBe(true);
      expect(bs.assets.sundryDebtorsPaise).toBe(40000);
      expect(bs.assets.fixedAssetsPaise).toBe(30000);

      const icaiBs = generateIcaiBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(icaiBs.isBalanced).toBe(true);
      expect(icaiBs.totalAssetsPaise).toBe(bs.assets.totalAssetsPaise);

      const pnl = generateProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(pnl.salesTotalPaise).toBe(40000);
      expect(pnl.netProfitPaise).toBe(30000);

      const icaiPnl = generateIcaiProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2026-06-30' });
      expect(icaiPnl.lines.find((l) => l.lineCode === 'PL.IV.EMP')?.currentAmountPaise).toBe(10000);
      expect(icaiPnl.netProfitPaise).toBe(30000);

      // 3. Circular loop guard + cascade update + delete guard
      expect(() => updateGroupQuery(db, { id: 'grp_sundry_debtors', parent_group_id: 'grp_west_cust' })).toThrow(/circular/i);
      const impact = getGroupImpactQuery(db, 'grp_sundry_debtors');
      expect(impact).toEqual({ directLedgerCount: 0, totalLedgerCount: 1, childGroupCount: 1, descendantGroupCount: 1 });

      // Move Trade Customers to Primary + Other Current Assets and confirm West Zone Clients cascades
      updateGroupQuery(db, { id: 'grp_sundry_debtors', parent_group_id: null, fs_line_code: 'BS.A.C.OTH' });
      const westAfter = db.prepare('SELECT fs_line_code FROM account_groups WHERE id = ?').get('grp_west_cust') as any;
      expect(westAfter.fs_line_code).toBe('BS.A.C.OTH');
      expect(() => deleteGroupQuery(db, 'grp_sundry_debtors')).toThrow(/System groups cannot be deleted/i);

      // 4. Summary tree nests ledgers inside their group node
      const tree = getGroupSummaryTreeQuery(db);
      const customersRoot = tree.find((n) => n.id === 'grp_sundry_debtors')!;
      expect(customersRoot.children[0].ledgers?.[0]).toMatchObject({ name: 'Pune Motors', netBalancePaise: 40000 });

      const auditRows = db.prepare("SELECT action, entity_id FROM audit_edit_log WHERE entity_type = 'account_group'").all() as any[];
      expect(auditRows.length).toBeGreaterThanOrEqual(4);
    } finally {
      db.close();
    }
  });

  it('CreateGroupForm supports Primary groups and editing built-in groups without lock restrictions', async () => {
    const querySpy = vi.fn().mockResolvedValue([]);
    (window as any).lekhaDb = { query: querySpy };

    render(<CreateGroupForm onCancel={vi.fn()} onSuccess={vi.fn()} />);
    fireEvent.focus(screen.getByLabelText('Under (Parent Group)'));
    fireEvent.mouseDown(screen.getByText('None — Top-Level (Primary) Group'));
    expect(screen.getByRole('radiogroup', { name: 'Accounting Nature' })).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Income' }));
    fireEvent.change(screen.getByLabelText(/Group Name/i), { target: { value: 'Consulting Fee Group' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Group/i }));

    await waitFor(() => {
      expect(querySpy).toHaveBeenCalledWith(
        'group:insert',
        expect.objectContaining({
          name: 'Consulting Fee Group',
          parent_group_id: null,
          nature: 'Income'
        })
      );
    });

    cleanup();
    render(<CreateGroupForm groupToEdit={mockGroupsState[1]} onCancel={vi.fn()} onSuccess={vi.fn()} />);
    const nameInput = screen.getByLabelText(/Group Name/i) as HTMLInputElement;
    expect(nameInput.disabled).toBe(false);
    fireEvent.change(nameInput, { target: { value: 'Trade Receivables Master' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Group/i }));

    await waitFor(() => {
      expect(querySpy).toHaveBeenCalledWith(
        'group:update',
        expect.objectContaining({
          id: 'grp_sd',
          name: 'Trade Receivables Master'
        })
      );
    });
  });

  it('GroupSummaryView nests ledgers, exposes Alter & Move Parent on built-in groups, and CreateLedgerForm indents hierarchy', async () => {
    const sampleTree = [
      {
        id: 'grp_ca',
        name: 'Current Assets',
        parentGroupId: null,
        nature: 'Asset',
        affectsGrossProfit: false,
        isSystem: true,
        fsLineCode: 'BS.A.C.OTH',
        ledgerCount: 1,
        closingDebitPaise: 15000,
        closingCreditPaise: 0,
        netBalancePaise: 15000,
        balanceType: 'Dr',
        children: [],
        ledgers: [{ id: 'l_cash', name: 'Office Cash', closingDebitPaise: 15000, closingCreditPaise: 0, netBalancePaise: 15000, balanceType: 'Dr' }]
      }
    ];
    const querySpy = vi.fn().mockImplementation(async (name: string) => (name === 'group:getSummaryTree' ? sampleTree : {}));
    (window as any).lekhaDb = { query: querySpy };

    const alterSpy = vi.fn();
    const openLedgerSpy = vi.fn();
    render(<GroupSummaryView onAlterGroup={alterSpy} onOpenLedger={openLedgerSpy} />);

    expect(await screen.findByText('Office Cash')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Alter Group Current Assets'));
    expect(alterSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'grp_ca' }));

    fireEvent.click(screen.getByLabelText('Move Parent for Current Assets'));
    expect(screen.getByText(/Move Parent Group: Current Assets/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Move Group/i }));
    await waitFor(() => expect(querySpy).toHaveBeenCalledWith('group:update', expect.objectContaining({ id: 'grp_ca', parent_group_id: null })));

    fireEvent.click(screen.getByText('Office Cash'));
    expect(openLedgerSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'l_cash', name: 'Office Cash' }));

    cleanup();
    render(<MastersGroupsTable groups={mockGroupsState} onAlter={alterSpy} />);
    expect(screen.getByLabelText('Alter Group Current Assets')).toBeTruthy();
    expect(screen.getAllByText('Primary (Top-Level)').length).toBeGreaterThanOrEqual(1);

    cleanup();
    render(<CreateLedgerForm onCancel={vi.fn()} />);
    const selectInput = screen.getByLabelText('Under (Account Group)');
    fireEvent.focus(selectInput);
    expect(within(document.body).getByText(/South Zone Debtors/)).toBeTruthy();
    expect(within(document.body).getByText(/Current Assets › Sundry Debtors/)).toBeTruthy();
  });
});
