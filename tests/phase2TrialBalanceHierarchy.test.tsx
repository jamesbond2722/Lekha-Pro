// @vitest-environment jsdom
import React from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import {
  buildTrialBalanceTree,
  flattenTrialBalanceTree
} from '../src/shared/trialBalanceGrouping';
import { buildTrialBalanceExportData } from '../src/shared/reportExportBuilders';
import { DEFAULT_REPORT_F12_CONFIG } from '../src/shared/reportF12Config';
import { TrialBalanceView } from '../src/components/reports/TrialBalanceView';
import { ReportConfigProvider } from '../src/context/ReportConfigContext';
import { AppContext } from '../src/context/AppContext';

function makeAppMock(openTab = vi.fn()) {
  return {
    activeCompany: {
      id: 'c1',
      name: 'Hierarchy Test Co',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31'
    },
    ledgers: [],
    vouchers: [],
    currentDate: '2026-06-30',
    periodFrom: '2026-04-01',
    periodTo: '2026-06-30',
    activeTab: { id: 'tb-tab', title: 'Trial Balance', view: 'trialBalance', metadata: {} },
    setActiveView: vi.fn(),
    openTab,
    setPeriod: vi.fn(),
    setIsPeriodModalOpen: vi.fn()
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete (window as any).lekhaDb;
});

describe('Phase 2: Multi-Level Expandable Trial Balance Tree', () => {
  it('returns group hierarchy & groupId from SQLite and builds accurate multi-level rolled-up tree + exports', () => {
    const db = new Database(':memory:') as unknown as SqliteDatabase;
    try {
      runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
      db.prepare(`
        INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
        VALUES ('current', 'Hierarchy Co', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')
      `).run();

      db.prepare(`
        INSERT INTO account_groups (id, name, parent_group_id, nature)
        VALUES ('g_ca', 'Current Assets', NULL, 'Asset'),
               ('g_sd', 'Sundry Debtors', 'g_ca', 'Asset'),
               ('g_nz', 'North Zone Debtors', 'g_sd', 'Asset'),
               ('g_empty', 'Unused Sub Group', 'g_ca', 'Asset'),
               ('g_sales', 'Sales Accounts', NULL, 'Income')
      `).run();

      db.prepare(`
        INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type)
        VALUES ('l_cash', 'Petty Cash', 'g_ca', 10000, 'Dr'),
               ('l_party', 'Delhi Retailers', 'g_nz', 0, 'Dr'),
               ('l_sale', 'Local Sales', 'g_sales', 0, 'Cr')
      `).run();

      postVoucher(db, {
        voucherType: 'Sales',
        voucherNumber: 'SL-10',
        date: '2026-04-15',
        narration: 'Credit sale to north party',
        entries: [
          { ledgerId: 'l_party', type: 'Dr', amountPaise: 50000 },
          { ledgerId: 'l_sale', type: 'Cr', amountPaise: 50000 }
        ]
      });

      const report = generateTrialBalanceReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
      expect(report.groups?.length).toBeGreaterThanOrEqual(5);
      expect(report.items.find((i) => i.ledgerId === 'l_party')?.groupId).toBe('g_nz');

      const tree = buildTrialBalanceTree(report.items, report.groups, 'alpha_asc');
      const currentAssets = tree.find((n) => n.groupId === 'g_ca');
      expect(currentAssets).toBeDefined();
      expect(currentAssets?.closingDrPaise).toBe(60000);
      expect(currentAssets?.ledgerCount).toBe(2);
      expect(currentAssets?.children.map((c) => c.groupName)).toEqual(['Sundry Debtors']); // Empty sub-group pruned!

      const sundryDebtors = currentAssets?.children[0];
      expect(sundryDebtors?.children.map((c) => c.groupName)).toEqual(['North Zone Debtors']);
      expect(sundryDebtors?.children[0].ledgers.map((l) => l.ledgerName)).toEqual(['Delhi Retailers']);

      const condensedRows = flattenTrialBalanceTree(tree, new Set(), false);
      expect(condensedRows.map((r) => (r.kind === 'group' ? r.node.groupName : r.item.ledgerName))).toEqual([
        'Current Assets',
        'Sales Accounts'
      ]);

      const partialExport = buildTrialBalanceExportData({
        items: report.items,
        groups: report.groups,
        cfg: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, viewMode: 'group', isDetailed: false },
        expandedGroups: new Set(['g_ca', 'g_sd'])
      });
      expect(partialExport.rows.map((r) => String(r[0]))).toEqual([
        'Current Assets',
        '  Sundry Debtors',
        '    North Zone Debtors',
        '  Petty Cash',
        'Sales Accounts',
        'TOTAL (Filtered)'
      ]);
    } finally {
      db.close();
    }
  });

  it('guards against circular parent group cycles cleanly', () => {
    const tree = buildTrialBalanceTree(
      [
        {
          ledgerId: 'l1',
          ledgerName: 'Loop Ledger',
          groupId: 'g1',
          groupName: 'Loop A',
          openingPaise: 0,
          openingType: 'Dr',
          debitPaise: 1000,
          creditPaise: 0,
          closingDrPaise: 1000,
          closingCrPaise: 0
        }
      ],
      [
        { id: 'g1', name: 'Loop A', parentGroupId: 'g2' },
        { id: 'g2', name: 'Loop B', parentGroupId: 'g1' }
      ]
    );
    expect(tree).toHaveLength(1);
    expect(tree[0].closingDrPaise).toBe(1000);
  });

  it('starts collapsed at Main Headings in UI and toggles Main Heading -> Sub-Group -> Sub-Sub-Group -> Ledger with click/keyboard', async () => {
    const openTab = vi.fn();
    (window as any).lekhaDb = {
      reports: {
        trialBalance: vi.fn().mockResolvedValue({
          success: true,
          data: {
            groups: [
              { id: 'g_ca', name: 'Current Assets', parentGroupId: null, nature: 'Asset' },
              { id: 'g_sd', name: 'Sundry Debtors', parentGroupId: 'g_ca', nature: 'Asset' },
              { id: 'g_nz', name: 'North Zone Debtors', parentGroupId: 'g_sd', nature: 'Asset' },
              { id: 'g_ie', name: 'Indirect Expenses', parentGroupId: null, nature: 'Expense' }
            ],
            items: [
              { ledgerId: 'l_party', ledgerName: 'Delhi Retailers', groupId: 'g_nz', groupName: 'North Zone Debtors', openingPaise: 0, openingType: 'Dr', debitPaise: 50000, creditPaise: 0, closingDrPaise: 50000, closingCrPaise: 0 },
              { ledgerId: 'l_rent', ledgerName: 'Office Rent', groupId: 'g_ie', groupName: 'Indirect Expenses', openingPaise: 0, openingType: 'Cr', debitPaise: 0, creditPaise: 50000, closingDrPaise: 0, closingCrPaise: 50000 }
            ],
            totalOpeningDrPaise: 0,
            totalOpeningCrPaise: 0,
            totalDebitPaise: 50000,
            totalCreditPaise: 50000,
            totalClosingDrPaise: 50000,
            totalClosingCrPaise: 50000,
            isBalanced: true
          }
        })
      }
    };

    render(
      <AppContext.Provider value={makeAppMock(openTab) as any}>
        <ReportConfigProvider>
          <TrialBalanceView />
        </ReportConfigProvider>
      </AppContext.Provider>
    );

    // 1. Starts collapsed at Main Headings only
    const table = await waitFor(() => {
      const t = screen.getByRole('table');
      expect(within(t).getByText('Current Assets')).toBeTruthy();
      return t;
    });
    expect(within(table).queryByText('Sundry Debtors')).toBeNull();
    expect(within(table).queryByText('North Zone Debtors')).toBeNull();
    expect(within(table).queryByText('Delhi Retailers')).toBeNull();

    // 2. Press Enter on Main Heading -> expands Sundry Debtors only (sub-levels stay collapsed!)
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(within(table).getByText('Sundry Debtors')).toBeTruthy();
    expect(within(table).queryByText('North Zone Debtors')).toBeNull();

    // 3. ArrowRight steps into Sundry Debtors, Enter expands North Zone Debtors, then click toggles it -> shows Delhi Retailers
    fireEvent.keyDown(document.body, { key: 'ArrowRight' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(within(table).getByText('North Zone Debtors')).toBeTruthy();
    expect(within(table).queryByText('Delhi Retailers')).toBeNull();

    fireEvent.click(within(table).getByText('North Zone Debtors'));
    expect(within(table).getByText('Delhi Retailers')).toBeTruthy();

    // 4. Press ArrowDown from North Zone Debtors -> Delhi Retailers, Enter opens Ledger Statement
    fireEvent.keyDown(document.body, { key: 'ArrowDown' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(openTab).toHaveBeenCalledWith('ledgerStatement', 'Delhi Retailers (Ledger)', {
      ledgerId: 'l_party',
      ledgerName: 'Delhi Retailers'
    });

    // 5. Typing a search query auto-expands matching branches
    fireEvent.click(within(table).getByText('North Zone Debtors')); // collapse sub-group first
    fireEvent.click(within(table).getByText('Current Assets')); // collapse root first
    expect(within(table).queryByText('Delhi Retailers')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText(/Filter ledger or group/i), {
      target: { value: 'Delhi Retailers' }
    });
    expect(within(table).getByText('Delhi Retailers')).toBeTruthy();
  });
});
