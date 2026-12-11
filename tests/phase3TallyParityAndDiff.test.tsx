// @vitest-environment jsdom
import React from 'react';
import Database from 'better-sqlite3';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { runMigrations } from '../electron/db/migrationRunner';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { TrialBalanceDiffModal } from '../src/components/reports/TrialBalanceDiffModal';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 3: Tally Live Sync parity, FY auto-align & Trial Balance diagnostics', () => {
  it('parses godown opening balances and voucher bill allocations, aligns empty FY, and diagnoses TB differences', () => {
    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <GROUP NAME="Sundry Debtors"><PARENT>Current Assets</PARENT></GROUP>
        <GROUP NAME="Sales Accounts"><PARENT>Primary</PARENT><ISREVENUE>Yes</ISREVENUE></GROUP>
        <GODOWN NAME="Warehouse North" />
        <UNIT NAME="PCS"><FORMALNAME>Pieces</FORMALNAME><DECIMALPLACES>0</DECIMALPLACES></UNIT>
        <LEDGER NAME="Acme Buyer">
          <PARENT>Sundry Debtors</PARENT>
          <OPENINGBALANCE>-5000.00</OPENINGBALANCE>
        </LEDGER>
        <LEDGER NAME="Sales A/c">
          <PARENT>Sales Accounts</PARENT>
          <OPENINGBALANCE>1000.00</OPENINGBALANCE>
        </LEDGER>
        <STOCKITEM NAME="Widget X">
          <BASEUNITS>PCS</BASEUNITS>
          <OPENINGBALANCE>10 PCS</OPENINGBALANCE>
          <OPENINGRATE>100.00/PCS</OPENINGRATE>
          <OPENINGVALUE>-1000.00</OPENINGVALUE>
          <BATCHALLOCATIONS.LIST>
            <GODOWNNAME>Warehouse North</GODOWNNAME>
            <OPENINGBALANCE>10 PCS</OPENINGBALANCE>
            <OPENINGRATE>100.00/PCS</OPENINGRATE>
            <OPENINGVALUE>-1000.00</OPENINGVALUE>
          </BATCHALLOCATIONS.LIST>
        </STOCKITEM>
        <VOUCHER VCHTYPE="Sales" ACTION="Create">
          <DATE>20220515</DATE>
          <VOUCHERNUMBER>INV-22-01</VOUCHERNUMBER>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Acme Buyer</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-1200.00</AMOUNT>
            <BILLALLOCATIONS.LIST>
              <NAME>INV-22-01</NAME>
              <BILLTYPE>New Ref</BILLTYPE>
              <AMOUNT>-1200.00</AMOUNT>
            </BILLALLOCATIONS.LIST>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Sales A/c</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>1200.00</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const bundle = parseTallyXmlInNode(xml, 'KSPCB Test');
    expect(bundle.stockItems[0].godownOpenings).toEqual([
      {
        godownName: 'Warehouse North',
        openingQtyMilli: 10000,
        openingRatePaise: 10000,
        openingValuePaise: 100000
      }
    ]);
    expect(bundle.vouchers[0].entries[0].billRefs).toEqual([
      {
        refName: 'INV-22-01',
        refType: 'NewRef',
        amountPaise: 120000,
        type: 'Dr'
      }
    ]);

    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));

    // Simulate blank 2026-27 shell with standard root groups receiving 2022-23 books
    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'KSPCB Test', 'Karnataka', '29', '2026-04-01', '2027-03-31', '2026-04-01')
      ON CONFLICT(id) DO UPDATE SET financial_year_start = '2026-04-01', financial_year_end = '2027-03-31'
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default, fs_line_code)
      VALUES ('grp_ca', 'Current Assets', 'Asset', 0, 1, 'BS.A.C'),
             ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1, 'BS.A.C.TR'),
             ('grp_sales', 'Sales Accounts', 'Income', 1, 1, 'PL.I.R'),
             ('grp_suspense', 'Suspense A/c', 'Liability', 0, 1, 'BS.L.C')
    `).run();

    const summary = executeTallyBundleImport(db, bundle, {
      openingFyStartDate: '2022-04-01',
      mode: 'running',
      skipDuplicateVouchers: true,
      autoCreateMissingLedgers: true
    });

    expect(summary.success).toBe(true);
    expect(summary.vouchersImported).toBe(1);
    expect(summary.matchedPeriod).toEqual({ fromDate: '2022-04-01', toDate: '2023-03-31' });

    const settingsRow = db
      .prepare('SELECT financial_year_start, financial_year_end FROM settings WHERE id = ?')
      .get('current') as { financial_year_start: string; financial_year_end: string };
    expect(settingsRow.financial_year_start).toBe('2022-04-01');
    expect(settingsRow.financial_year_end).toBe('2023-03-31');

    const gdOpenings = db.prepare('SELECT * FROM item_godown_opening_balances').all() as any[];
    expect(gdOpenings.length).toBe(1);
    expect(gdOpenings[0].opening_qty_milli).toBe(10000);
    expect(gdOpenings[0].opening_value_paise).toBe(100000);

    const billRefs = db.prepare('SELECT * FROM bill_references').all() as any[];
    expect(billRefs.length).toBe(1);
    expect(billRefs[0].ref_name).toBe('INV-22-01');
    expect(billRefs[0].ref_type).toBe('NewRef');

    // Querying TB in wrong future FY (2026-04-01..2026-12-04) detects out-of-period vouchers + opening diff
    const tb = generateTrialBalanceReport(db, { fromDate: '2026-04-01', toDate: '2026-12-04' });
    expect(tb.isBalanced).toBe(false);
    expect(tb.diagnostics).toBeDefined();
    expect(tb.diagnostics!.openingDiffPaise).toBe(400000); // Dr 5000 - Cr 1000
    expect(tb.diagnostics!.stockItemsOpeningPaise).toBe(100000);
    expect(tb.diagnostics!.voucherDateSummary.totalVouchers).toBe(1);
    expect(tb.diagnostics!.voucherDateSummary.inPeriodVouchers).toBe(0);
    expect(tb.diagnostics!.causes.some((c) => /outside the selected period/i.test(c.detail))).toBe(true);

    // Render TrialBalanceDiffModal and test 1-click period match + Esc close
    const onSwitchPeriod = vi.fn();
    const onClose = vi.fn();
    render(
      <TrialBalanceDiffModal
        isOpen={true}
        diagnostics={tb.diagnostics!}
        onClose={onClose}
        onSwitchPeriod={onSwitchPeriod}
      />
    );

    expect(screen.getByText(/Trial Balance Difference Detective/i)).toBeTruthy();
    fireEvent.click(screen.getByText(/Match Books Period/i));
    expect(onSwitchPeriod).toHaveBeenCalledWith('2022-05-15', '2022-05-15');
    expect(onClose).toHaveBeenCalled();

    db.close();
  });
});
