// @vitest-environment jsdom
import React from 'react';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { parseTallyXmlDocument } from '../src/services/tallyXmlParser';
import { inferDatesFromCompanyName } from '../electron/engine/liveTallyQueries';
import { fetchVoucherChunkRecursive } from '../electron/engine/liveTallyTransport';
import { TallyImportPreviewCard } from '../src/components/utilities/TallyImportPreviewCard';

const MULTI_ITEM_TALLY_XML = `
<ENVELOPE>
  <BODY>
    <IMPORTDATA>
      <REQUESTDATA>
        <TALLYMESSAGE>
          <COMPANY NAME="M.S.AGENCIES - (from 1-Apr-25)">
            <STARTINGFROM>20250401</STARTINGFROM>
          </COMPANY>
          <LEDGER NAME="GST STATE SAIES @18%">
            <PARENT>Sales Accounts</PARENT>
          </LEDGER>
          <LEDGER NAME="CGST @9%">
            <PARENT>Duties &amp; Taxes</PARENT>
          </LEDGER>
          <LEDGER NAME="SGST@9%">
            <PARENT>Duties &amp; Taxes</PARENT>
          </LEDGER>
          <LEDGER NAME="ROUND OFF">
            <PARENT>Indirect Expenses</PARENT>
          </LEDGER>
          <VOUCHER VCHTYPE="Sales">
            <DATE>20260331</DATE>
            <VOUCHERNUMBER>1595</VOUCHERNUMBER>
            <PARTYLEDGERNAME>Cash</PARTYLEDGERNAME>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>Cash</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-6438.00</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>CGST @9%</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>491.04</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>SGST@9%</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>491.04</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>ROUND OFF</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-0.08</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>15wt MB Panel</STOCKITEMNAME>
              <BILLEDQTY>3.00 PCS</BILLEDQTY>
              <RATE>295.00/PCS</RATE>
              <AMOUNT>885.00</AMOUNT>
              <ACCOUNTINGALLOCATIONS.LIST>
                <LEDGERNAME>GST STATE SAIES @18%</LEDGERNAME>
                <AMOUNT>885.00</AMOUNT>
              </ACCOUNTINGALLOCATIONS.LIST>
            </ALLINVENTORYENTRIES.LIST>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>Current Tape</STOCKITEMNAME>
              <BILLEDQTY>2.00 PCS</BILLEDQTY>
              <RATE>18.00/PCS</RATE>
              <AMOUNT>36.00</AMOUNT>
              <ACCOUNTINGALLOCATIONS.LIST>
                <LEDGERNAME>GST STATE SAIES @18%</LEDGERNAME>
                <AMOUNT>36.00</AMOUNT>
              </ACCOUNTINGALLOCATIONS.LIST>
            </ALLINVENTORYENTRIES.LIST>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>12M Metal Box</STOCKITEMNAME>
              <BILLEDQTY>1.00 PCS</BILLEDQTY>
              <RATE>4535.00/PCS</RATE>
              <AMOUNT>4535.00</AMOUNT>
              <ACCOUNTINGALLOCATIONS.LIST>
                <LEDGERNAME>GST STATE SAIES @18%</LEDGERNAME>
                <AMOUNT>4535.00</AMOUNT>
              </ACCOUNTINGALLOCATIONS.LIST>
            </ALLINVENTORYENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
`;

const tempDirs: string[] = [];

afterEach(() => {
  cleanup();
  closeCompanyDatabase();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
});

describe('Phase 21: Tally XML Consolidation, GST Fidelity, Live Fallback & Coverage Warnings', () => {
  it('consolidates duplicate Sales ledger allocations and infers 18% GST in both Node and browser XML parsers', () => {
    const nodeBundle = parseTallyXmlInNode(MULTI_ITEM_TALLY_XML, 'Node Test');
    const domBundle = parseTallyXmlDocument(MULTI_ITEM_TALLY_XML, 'Browser Test');

    for (const bundle of [nodeBundle, domBundle]) {
      expect(bundle.vouchers).toHaveLength(1);
      const v = bundle.vouchers[0];

      // 3 inventory lines -> 1 consolidated GST STATE SAIES @18% entry (not 3 duplicate rows!)
      const salesEntries = v.entries.filter((e) => e.ledgerName === 'GST STATE SAIES @18%');
      expect(salesEntries).toHaveLength(1);
      expect(salesEntries[0].amountPaise).toBe(545600);
      expect(v.subtotalPaise).toBe(545600);
      expect(v.cgstPaise).toBe(49104);
      expect(v.sgstPaise).toBe(49104);
      expect(v.roundOffPaise).toBe(-8);
      expect(v.totalAmountPaise).toBe(643808);
      expect(v.inventoryEntries.every((ie) => ie.gstRatePercent === 18)).toBe(true);

      // Sparse-FY coverage warning raised cleanly for 31-Mar-2026 only export
      expect(bundle.monthlyCoverage).toHaveLength(12);
      expect(bundle.warnings.some((w) => /Alt\+F2|empty/i.test(w))).toBe(true);
    }
  });

  it('persists consolidated entries, voucher tax headers, and 18% stock movement GST into SQLite', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-p21-'));
    tempDirs.push(tmpDir);
    const dbPath = path.join(tmpDir, 'msagencies.lekhapro');

    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'M.S.AGENCIES',
      state: 'Karnataka',
      stateCode: '29',
      financialYearStart: '2025-04-01',
      financialYearEnd: '2026-03-31',
      booksBeginningFrom: '2025-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      templatesDir: path.resolve('electron/templates'),
      migrationsDir: path.resolve('electron/migrations')
    });

    const openRes = openCompanyDatabase(dbPath, path.resolve('electron/migrations'));
    expect(openRes.success).toBe(true);
    const db = getCompanyDb();

    const bundle = parseTallyXmlInNode(MULTI_ITEM_TALLY_XML, 'Node Test');
    const summary = executeTallyBundleImport(db, bundle, {
      openingFyStartDate: '2025-04-01',
      mode: 'running',
      skipDuplicateVouchers: true,
      autoCreateMissingLedgers: true
    });
    expect(summary.success).toBe(true);
    expect(summary.vouchersImported).toBe(1);

    const vchRow = db.prepare('SELECT subtotal_paise, cgst_paise, sgst_paise, round_off_paise, total_paise FROM vouchers WHERE voucher_number = ?').get('1595') as any;
    expect(vchRow).toMatchObject({
      subtotal_paise: 545600,
      cgst_paise: 49104,
      sgst_paise: 49104,
      round_off_paise: -8
    });

    const salesLedgerRows = db.prepare(`
      SELECT ve.amount_paise FROM voucher_entries ve
      JOIN ledgers l ON l.id = ve.ledger_id
      WHERE l.name = 'GST STATE SAIES @18%'
    `).all() as any[];
    expect(salesLedgerRows).toHaveLength(1);
    expect(salesLedgerRows[0].amount_paise).toBe(545600);

    const smRows = db.prepare('SELECT gst_rate_percent, cgst_paise, sgst_paise FROM stock_movements').all() as any[];
    expect(smRows).toHaveLength(3);
    expect(smRows.every((r) => r.gst_rate_percent === 18 && r.cgst_paise > 0 && r.sgst_paise > 0)).toBe(true);
  });

  it('parses "M.S.AGENCIES - (from 1-Apr-25)" dates and falls back to Voucher Collection when Day Book is empty', async () => {
    expect(inferDatesFromCompanyName('M.S.AGENCIES - (from 1-Apr-25)')).toEqual({
      fromDate: '2025-04-01',
      toDate: '2026-03-31'
    });

    const mockTransport = ((_opts: any, cb: (res: any) => void) => {
      let sentXml = '';
      const req: any = new EventEmitter();
      req.write = (c: string) => { sentXml += String(c); };
      req.destroy = vi.fn();
      req.end = () => {
        const res: any = new EventEmitter();
        cb(res);
        const body = sentXml.includes('LekhaVoucherCol')
          ? '<ENVELOPE><BODY><DATA><COLLECTION><VOUCHER VCHTYPE="Sales"><DATE>20250502</DATE><VOUCHERNUMBER>S-5</VOUCHERNUMBER><ALLLEDGERENTRIES.LIST><LEDGERNAME>Cash</LEDGERNAME><AMOUNT>-100</AMOUNT></ALLLEDGERENTRIES.LIST><ALLLEDGERENTRIES.LIST><LEDGERNAME>Sales</LEDGERNAME><AMOUNT>100</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></COLLECTION></DATA></BODY></ENVELOPE>'
          : '<ENVELOPE><BODY><DATA/></BODY></ENVELOPE>';
        res.emit('data', Buffer.from(body, 'utf8'));
        res.emit('end');
      };
      return req;
    }) as any;

    const docs = await fetchVoucherChunkRecursive(
      9000,
      'M.S.AGENCIES - (from 1-Apr-25)',
      { fromIso: '2025-05-01', toIso: '2025-05-31', label: 'May 2025' },
      5000,
      mockTransport
    );
    expect(docs).toHaveLength(1);
    expect(docs[0].xml).toContain('S-5');
  });

  it('displays Month-by-Month Voucher Coverage strip and completeness warning in TallyImportPreviewCard', () => {
    const bundle = parseTallyXmlInNode(MULTI_ITEM_TALLY_XML, 'Preview');
    render(
      <TallyImportPreviewCard
        activeCompanyName="M.S.AGENCIES"
        bundle={bundle}
        options={{
          openingFyStartDate: '2025-04-01',
          mode: 'running',
          skipDuplicateVouchers: true,
          autoCreateMissingLedgers: true
        }}
        isImporting={false}
        onChangeOptions={vi.fn()}
        onConfirmImport={vi.fn()}
        onClear={vi.fn()}
      />
    );
    expect(screen.getByText(/Month-by-Month Voucher Coverage/i)).toBeTruthy();
    expect(screen.getByText(/2026-03-31 → 2026-03-31/i)).toBeTruthy();
    expect(screen.getByText(/Pre-Import Checks/i)).toBeTruthy();
  });
});
