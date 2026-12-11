// @vitest-environment jsdom
import React from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { runMigrations } from '../electron/db/migrationRunner';
import { getGroupByIdQuery, insertGroupQuery, updateGroupQuery } from '../electron/db/queries/groupQueries';
import { CreateGroupForm } from '../src/components/masters/CreateGroupForm';
import { MasterTypeChooser } from '../src/components/masters/MasterTypeChooser';
import { buildGatewayMenuItems } from '../src/components/layout/gatewayMenuItems';

const openTabSpy = vi.fn();
const closeMasterSpy = vi.fn();
const deleteGroupSpy = vi.fn().mockResolvedValue(undefined);
const refreshDataSpy = vi.fn().mockResolvedValue(undefined);

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    groups: [
      { id: 'grp_ca', name: 'Current Assets', nature: 'Asset', fsLineCode: 'BS.A.C.CA', affectsGrossProfit: false, isSystem: true },
      { id: 'grp_custom', name: 'Zone A Debtors', alias: 'ZAD', parentGroupId: 'grp_ca', nature: 'Asset', fsLineCode: 'BS.A.C.TR', affectsGrossProfit: false, behavesLikeSubledger: true, nettDebitCredit: false, isSystem: false }
    ],
    refreshData: refreshDataSpy,
    deleteGroup: deleteGroupSpy,
    openTab: openTabSpy,
    closeMasterModal: closeMasterSpy
  })
}));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) =>
      ({ masAccountingMasters: 'Accounting Masters', masInventoryMasters: 'Inventory Masters' }[k] || k),
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));
vi.mock('../src/utils/appDialog', () => ({
  appConfirm: vi.fn().mockResolvedValue(true)
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 12: Tally List of Masters, Group Creation & Chart of Accounts', () => {
  it('applies migration 032 and persists alias, behaves_like_subledger & nett_debit_credit in SQLite', () => {
    const db = new Database(':memory:');
    try {
      const migResult = runMigrations(db as any, ':memory:', path.join(process.cwd(), 'electron', 'migrations'));
      expect(migResult.finalVersion).toBeGreaterThanOrEqual(32);

      const inserted = insertGroupQuery(db as any, {
        id: 'grp_branch_exp',
        name: 'Branch Indirect Expenses',
        alias: 'BIE',
        parent_group_id: null,
        nature: 'Expense',
        affects_gross_profit: false,
        behaves_like_subledger: true,
        nett_debit_credit: true
      });
      expect(inserted.alias).toBe('BIE');
      expect(inserted.behaves_like_subledger).toBe(1);
      expect(inserted.nett_debit_credit).toBe(1);

      const updated = updateGroupQuery(db as any, {
        id: 'grp_branch_exp',
        alias: 'BIE-2',
        behaves_like_subledger: false
      });
      expect(updated.alias).toBe('BIE-2');
      expect(updated.behaves_like_subledger).toBe(0);
      expect(getGroupByIdQuery(db as any, 'grp_branch_exp')?.nett_debit_credit).toBe(1);
    } finally {
      db.close();
    }
  });

  it('renders Tally Group Creation with (alias), List of Groups ♦ Primary pane, toggles, and Q/A/D keys', async () => {
    const querySpy = vi.fn().mockResolvedValue([]);
    (window as any).lekhaDb = { query: querySpy };

    render(<CreateGroupForm onCancel={vi.fn()} onSuccess={vi.fn()} />);

    expect(screen.getByLabelText('List of Groups')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: '♦ Primary' })[1]);
    expect(screen.getByRole('radiogroup', { name: 'Accounting Nature' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Group Name/i), { target: { value: 'Staff Advances' } });
    fireEvent.change(screen.getByLabelText(/\(alias\)/i), { target: { value: 'STFA' } });
    fireEvent.click(screen.getByLabelText(/Group behaves like a sub-ledger/i));
    fireEvent.click(screen.getByLabelText(/Nett Debit\/Credit Balances/i));
    fireEvent.click(screen.getByRole('button', { name: /Accept \/ Save Group/i }));

    await waitFor(() =>
      expect(querySpy).toHaveBeenCalledWith(
        'group:insert',
        expect.objectContaining({
          name: 'Staff Advances',
          alias: 'STFA',
          parent_group_id: null,
          behaves_like_subledger: true,
          nett_debit_credit: true
        })
      )
    );
  });

  it('renders Statutory Details in MasterTypeChooser and routes Company GST Details to Settings Hub', () => {
    render(<MasterTypeChooser onSelect={vi.fn()} />);
    expect(screen.getByText('Accounting Masters')).toBeTruthy();
    expect(screen.getByText('Inventory Masters')).toBeTruthy();
    expect(screen.getByText('Statutory Details')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Company GST Details/i }));
    expect(closeMasterSpy).toHaveBeenCalled();
    expect(openTabSpy).toHaveBeenCalledWith('configure', 'Settings & Preferences', { settingsTab: 'gst' });
  });

  it('exposes CHart of Accounts (H) without hotkey clash with GST Returns (G)', () => {
    const items = buildGatewayMenuItems('dashboard', vi.fn(), vi.fn(), vi.fn(), openTabSpy);
    const coa = items.find((i) => i.title === 'Chart of Accounts');
    const gst = items.find((i) => i.title === 'GST Returns');
    expect(coa?.keyChar).toBe('H');
    expect(gst?.keyChar).toBe('G');
    coa?.action();
    expect(openTabSpy).toHaveBeenCalledWith('masters', 'Chart of Accounts', { mastersTab: 'groupSummary' });
  });
});
