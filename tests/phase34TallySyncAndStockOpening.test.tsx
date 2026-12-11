// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { pullMastersInChunks } from '../electron/engine/liveTallyMastersSync';
import { getBillsOutstandingReport, getPendingBillsForLedger } from '../electron/engine/vouchers/billTrackingEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { executeNamedQuery } from '../electron/db/queries';
import { TrialBalanceDiffModal } from '../src/components/reports/TrialBalanceDiffModal';
import { MigrationStatusBanner } from '../src/components/utilities/MigrationStatusBanner';

function seedStandardGroups(db: SqliteDatabase) {
  db.prepare(`
    INSERT INTO account_groups (id, name, nature, affects_gross_profit, is_default, fs_line_code) VALUES
      ('grp_ca', 'Current Assets', 'Asset', 0, 1, 'BS.A.C'),
      ('grp_cl', 'Current Liabilities', 'Liability', 0, 1, 'BS.L.C'),
      ('grp_cap', 'Capital Account', 'Liability', 0, 1, 'BS.L.C.CA'),
      ('grp_debtors', 'Sundry Debtors', 'Asset', 0, 1, 'BS.A.C.TR'),
      ('grp_stock', 'Stock-in-Hand', 'Asset', 0, 1, 'BS.A.C.INV'),
      ('grp_cash', 'Cash-in-Hand', 'Asset', 0, 1, 'BS.A.C.CSH'),
      ('grp_sales', 'Sales Accounts', 'Income', 1, 1, 'PL.I.R'),
      ('grp_suspense', 'Suspense A/c', 'Liability', 0, 1, 'BS.L.C')
    ON CONFLICT(id) DO NOTHING
  `).run();
}

describe('Phase 34: TDL StringPart Sync, Opening Bills, Batch Stock & TB Repair', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
    db.prepare(`
      INSERT INTO settings (id, company_name, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
      VALUES ('current', 'M.S.AGENCIES', 'Karnataka', '29', '2025-04-01', '2026-03-31', '2025-04-01')
    `).run();
    seedStandardGroups(db);
  });

  afterEach(() => {
    cleanup();
    db.close();
  });

  it('uses valid $$Upper:($$StringPart:$Name:0:1) TDL formulas when pulling large ledger chunks', async () => {
    const sentBodies: string[] = [];
    const mockTransport: any = (_opts: any, cb: any) => {
      let body = '';
      const listeners: Record<string, (arg: any) => void> = {};
      return {
        on: (ev: string, fn: (arg: any) => void) => { listeners[ev] = fn; },
        setTimeout: vi.fn(),
        destroy: vi.fn(),
        write: (chunk: any) => { body += String(chunk); },
        end: () => {
          sentBodies.push(body);
          const isAllAccounts = body.includes('List of Accounts');
          const isSingleLedger = body.includes('<TYPE>Ledger</TYPE>') && !/StringPart/i.test(body);
          if (isAllAccounts || isSingleLedger) {
            listeners['error']?.(new Error('CHUNK_TOO_LARGE'));
            return;
          }
          cb({
            statusCode: 200,
            on: (ev: string, fn: any) => {
              if (ev === 'data') fn(Buffer.from('<ENVELOPE></ENVELOPE>'));
              if (ev === 'end') fn();
            }
          });
        }
      };
    };

    const masterDocs: any[] = [];
    await pullMastersInChunks({
      port: 9000,
      companyName: 'M.S.AGENCIES',
      masterTimeout: 5000,
      totalSteps: 7,
      transport: mockTransport,
      pushDoc: (label, xml, target) => target.push({ label, xml }),
      masterDocs,
      warnings: []
    });

    const prefixPayloads = sentBodies.filter((b) => /StringPart/i.test(b));
    expect(prefixPayloads.length).toBe(4);
    expect(sentBodies.some((b) => /StringFind/i.test(b))).toBe(false);
    expect(prefixPayloads[0]).toContain('$$Upper:($$StringPart:$Name:0:1)');
  });

  it('imports batch/godown stock openings, ledger opening bill breakups, and reconciles Stock-in-Hand without strict 100p cutoff', () => {
    const xml = `
      <ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
        <UNIT NAME="PCS"><FORMALNAME>Pieces</FORMALNAME><DECIMALPLACES>0</DECIMALPLACES></UNIT>
        <GODOWN NAME="Main Godown" />
        <LEDGER NAME="Owner Capital">
          <PARENT>Capital Account</PARENT>
          <OPENINGBALANCE>80000.00</OPENINGBALANCE>
        </LEDGER>
        <LEDGER NAME="Cash">
          <PARENT>Cash-in-Hand</PARENT>
          <OPENINGBALANCE>0.00</OPENINGBALANCE>
        </LEDGER>
        <LEDGER NAME="Dr Sanjay">
          <PARENT>Sundry Debtors</PARENT>
          <OPENINGBALANCE>-30000.00</OPENINGBALANCE>
          <BILLALLOCATIONS.LIST>
            <NAME>OB-1401</NAME>
            <BILLDATE>20250210</BILLDATE>
            <AMOUNT>-18000.00</AMOUNT>
          </BILLALLOCATIONS.LIST>
          <BILLALLOCATIONS.LIST>
            <NAME>OB-1502</NAME>
            <BILLDATE>20250315</BILLDATE>
            <AMOUNT>-12000.00</AMOUNT>
          </BILLALLOCATIONS.LIST>
        </LEDGER>
        <STOCKITEM NAME="CPVC Pipe">
          <BASEUNITS>PCS</BASEUNITS>
          <BATCHALLOCATIONS.LIST>
            <GODOWNNAME>Main Godown</GODOWNNAME>
            <OPENINGBALANCE>500 PCS</OPENINGBALANCE>
            <OPENINGRATE>100.00/PCS</OPENINGRATE>
            <OPENINGVALUE>-50000.00</OPENINGVALUE>
          </BATCHALLOCATIONS.LIST>
        </STOCKITEM>
        <VOUCHER VCHTYPE="Receipt" ACTION="Create">
          <GUID>guid-rcp-1</GUID>
          <DATE>20250410</DATE>
          <VOUCHERNUMBER>R-1</VOUCHERNUMBER>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Cash</LEDGERNAME>
            <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
            <AMOUNT>-18000.00</AMOUNT>
          </ALLLEDGERENTRIES.LIST>
          <ALLLEDGERENTRIES.LIST>
            <LEDGERNAME>Dr Sanjay</LEDGERNAME>
            <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
            <AMOUNT>18000.00</AMOUNT>
            <BILLALLOCATIONS.LIST>
              <NAME>OB-1401</NAME>
              <BILLTYPE>Agst Ref</BILLTYPE>
              <AMOUNT>18000.00</AMOUNT>
            </BILLALLOCATIONS.LIST>
          </ALLLEDGERENTRIES.LIST>
        </VOUCHER>
      </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>
    `;

    const bundle = parseTallyXmlInNode(xml, 'Phase 34 XML');
    expect(bundle.stockItems[0].openingQtyMilli).toBe(500000);
    expect(bundle.stockItems[0].openingValuePaise).toBe(5000000);
    expect(bundle.ledgers.find((l) => l.name === 'Dr Sanjay')?.openingBillRefs).toHaveLength(2);

    const summary = executeTallyBundleImport(db, bundle, {
      openingFyStartDate: '2025-04-01',
      mode: 'running',
      skipDuplicateVouchers: true,
      autoCreateMissingLedgers: true
    });
    expect(summary.success).toBe(true);
    expect(summary.monthlyCoverage).toHaveLength(12);

    // Stock-in-Hand (Opening) balances Owner Capital Cr ₹80,000 vs Debtors ₹30,000 + Stock ₹50,000!
    const tb = generateTrialBalanceReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    expect(tb.isBalanced).toBe(true);

    // Opening bill OB-1401 settled by Receipt R-1; only OB-1502 (₹12,000) stays outstanding
    const sanjay = db.prepare(`SELECT id FROM ledgers WHERE name = 'Dr Sanjay'`).get() as { id: string };
    const pending = getPendingBillsForLedger(db, sanjay.id, '2025-04-30');
    expect(pending.map((p) => p.refName)).toEqual(['OB-1502']);
    expect(pending[0].pendingPaise).toBe(1200000);
    const outBills = getBillsOutstandingReport(db, { type: 'receivable', asOnDate: '2025-04-30' });
    expect(outBills).toHaveLength(1);
    expect(outBills[0].refName).toBe('OB-1502');
  });

  it('repairs missing Stock-in-Hand (Opening) on existing unbalanced DB via 1-click Repair button & updates altered GUID vouchers', () => {
    db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type) VALUES ('l_cap', 'Capital', 'grp_cap', 500000, 'Cr'), ('l_sales', 'Sales', 'grp_sales', 0, 'Cr'), ('l_cash', 'Cash', 'grp_cash', 0, 'Dr')`).run();
    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_pcs', 'Pieces', 'PCS', 0)`).run();
    db.prepare(`INSERT INTO godowns (id, name, is_default) VALUES ('gd_1', 'Main', 1)`).run();
    db.prepare(`INSERT INTO stock_items (id, name, unit_id, hsn_code, opening_qty_milli, opening_rate_paise, opening_value_paise, is_active) VALUES ('s_1', 'Pipe', 'u_pcs', '3917', 0, 0, 0, 1)`).run();
    db.prepare(`INSERT INTO item_godown_opening_balances (id, item_id, godown_id, opening_qty_milli, opening_rate_paise, opening_value_paise) VALUES ('go_1', 's_1', 'gd_1', 5000, 10000, 500000)`).run();

    // Before repair: TB is unbalanced even before stock_items top-level backfill
    executeNamedQuery(db, 'reports:repairStockOpening', {});
    const tbAfter = generateTrialBalanceReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
    expect(tbAfter.isBalanced).toBe(true);
    expect(tbAfter.totalOpeningDrPaise).toBe(500000);

    // GUID upsert test: import Sales v1 then altered v2 with same GUID
    const v1Xml = `<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA><TALLYMESSAGE>
      <VOUCHER VCHTYPE="Sales" ACTION="Create">
        <GUID>same-guid-99</GUID><DATE>20260330</DATE><VOUCHERNUMBER>1601</VOUCHERNUMBER>
        <ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-1000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
        <ALLLEDGERENTRIES.LIST><LEDGERNAME>Sales</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>1000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
      </VOUCHER>
    </TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    const s1 = executeTallyBundleImport(db, parseTallyXmlInNode(v1Xml), { openingFyStartDate: '2025-04-01', mode: 'running', skipDuplicateVouchers: true, autoCreateMissingLedgers: true });
    expect(s1.vouchersImported).toBe(1);

    const v2Xml = v1Xml.replace('20260330', '20260331').replace(/-1000\.00/g, '-1500.00').replace(/1000\.00/g, '1500.00');
    const s2 = executeTallyBundleImport(db, parseTallyXmlInNode(v2Xml), { openingFyStartDate: '2025-04-01', mode: 'running', skipDuplicateVouchers: true, autoCreateMissingLedgers: true });
    expect(s2.vouchersUpdated).toBe(1);
    const vCount = (db.prepare(`SELECT COUNT(*) AS cnt, MAX(total_paise) AS tot FROM vouchers WHERE external_guid = 'same-guid-99'`).get() as any);
    expect(vCount.cnt).toBe(1);
    expect(vCount.tot).toBe(150000);

    // UI checks: TrialBalanceDiffModal Repair Stock Opening button + MigrationStatusBanner monthly coverage
    const onRepair = vi.fn();
    render(
      <TrialBalanceDiffModal
        isOpen={true}
        diagnostics={{
          openingDrPaise: 0, openingCrPaise: 500000, openingDiffPaise: -500000,
          stockItemsOpeningPaise: 500000, stockLedgerOpeningPaise: 0,
          suspenseLedgerCount: 0, suspenseClosingPaise: 0,
          unbalancedVoucherCount: 0, unbalancedVouchers: [],
          voucherDateSummary: { totalVouchers: 1, inPeriodVouchers: 1, minDate: '2026-03-31', maxDate: '2026-03-31' },
          causes: []
        }}
        onClose={vi.fn()}
        onRepairStockOpening={onRepair}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Repair Stock-in-Hand Opening/i }));
    expect(onRepair).toHaveBeenCalledTimes(1);

    render(
      <MigrationStatusBanner
        type="success"
        text="Imported 1 voucher"
        logs={[]}
        monthlyCoverage={s2.monthlyCoverage}
      />
    );
    expect(screen.getByText(/Monthly Coverage Audit/i)).toBeTruthy();
    expect(screen.getByText(/11 empty month\(s\)/i)).toBeTruthy();
  });
});
