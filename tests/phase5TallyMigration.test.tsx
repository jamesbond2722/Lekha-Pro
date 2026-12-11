// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { splitImportedCompanyByYears } from '../electron/engine/tallySplitOrchestrator';
import { getAllFinancialYearsQuery } from '../electron/db/queries/financialYearQueries';
import { decodeTallyXmlBuffer, sanitizeTallyXml } from '../src/services/tallyXmlSanitizer';
import { parseTallyXmlDocument, mergeTallyBundles } from '../src/services/tallyXmlParser';
import { exportToTallyXml } from '../src/services/tallyXml';
import { TallyMigrationView } from '../src/components/utilities/TallyMigrationView';

const testDir = path.resolve(__dirname, '../temp_test_phase5');

const mockRefreshData = vi.fn().mockResolvedValue(undefined);
vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'comp_1',
      name: 'Alpha Distributors',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      state: 'Karnataka',
      gstin: '29ABCDE1234F1Z5'
    },
    ledgers: [
      { id: 'l1', companyId: 'comp_1', name: 'Cash', groupId: 'g1', openingBalancePaise: 50000, openingBalanceType: 'Dr', isActive: true }
    ],
    vouchers: [
      { id: 'v1', companyId: 'comp_1', voucherNumber: 'SL/22/1', voucherType: 'Sales', date: '2022-05-10', totalAmountPaise: 100000, entries: [] },
      { id: 'v2', companyId: 'comp_1', voucherNumber: 'SL/24/1', voucherType: 'Sales', date: '2024-06-15', totalAmountPaise: 250000, entries: [] }
    ],
    stockItems: [],
    periodFrom: '2024-04-01',
    periodTo: '2025-03-31',
    saveLedger: vi.fn(),
    saveVoucher: vi.fn(),
    refreshData: mockRefreshData
  })
}));

function buildEmptyCompany(filePath: string) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  seedCompanyDatabase({
    filePath,
    companyName: 'Migration Test Co',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2024-04-01',
    financialYearEnd: '2025-03-31',
    booksBeginningFrom: '2024-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    proprietorName: 'Owner',
    templatesDir: path.resolve(__dirname, '../electron/templates'),
    migrationsDir: path.resolve(__dirname, '../electron/migrations')
  } as any);
  return filePath;
}

const SAMPLE_MASTER_XML = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA>
  <TALLYMESSAGE>
    <GROUP NAME="&#4;North Zone Debtors"><PARENT>Sundry Debtors</PARENT></GROUP>
    <UNIT NAME="PCS"><FORMALNAME>Pieces</FORMALNAME><DECIMALPLACES>0</DECIMALPLACES></UNIT>
    <STOCKGROUP NAME="Hardware"><PARENT>Primary</PARENT></STOCKGROUP>
    <GODOWN NAME="Main Depot"></GODOWN>
    <LEDGER NAME="&#4;M/s R & S Traders">
      <PARENT>North Zone Debtors</PARENT>
      <OPENINGBALANCE>-15000.00</OPENINGBALANCE>
      <PARTYGSTIN>29ABCDE1234F1Z5</PARTYGSTIN>
      <LEDSTATENAME>Karnataka</LEDSTATENAME>
    </LEDGER>
    <LEDGER NAME="Local Sales">
      <PARENT>Sales Accounts</PARENT>
      <OPENINGBALANCE>0</OPENINGBALANCE>
    </LEDGER>
    <STOCKITEM NAME="Brass Valve">
      <PARENT>Hardware</PARENT>
      <BASEUNITS>PCS</BASEUNITS>
      <OPENINGBALANCE>10 PCS</OPENINGBALANCE>
      <OPENINGRATE>500.00/PCS</OPENINGRATE>
      <OPENINGVALUE>-5000.00</OPENINGVALUE>
      <GSTDETAILS.LIST><HSNCODE>8481</HSNCODE></GSTDETAILS.LIST>
    </STOCKITEM>
  </TALLYMESSAGE>
</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

const SAMPLE_TX_XML = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE><BODY><IMPORTDATA><REQUESTDATA>
  <TALLYMESSAGE>
    <VOUCHER VCHTYPE="Sales" ACTION="Create">
      <DATE>20220610</DATE>
      <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
      <VOUCHERNUMBER>INV-22-01</VOUCHERNUMBER>
      <PARTYLEDGERNAME>&#4;M/s R & S Traders</PARTYLEDGERNAME>
      <NARRATION>Old year sale</NARRATION>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>&#4;M/s R & S Traders</LEDGERNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <AMOUNT>-5000.00</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>Local Sales</LEDGERNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <AMOUNT>5000.00</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
      <ALLINVENTORYENTRIES.LIST>
        <STOCKITEMNAME>Brass Valve</STOCKITEMNAME>
        <GODOWNNAME>Main Depot</GODOWNNAME>
        <ACTUALQTY>5 PCS</ACTUALQTY>
        <RATE>1000.00/PCS</RATE>
        <AMOUNT>5000.00</AMOUNT>
      </ALLINVENTORYENTRIES.LIST>
    </VOUCHER>
    <VOUCHER VCHTYPE="Receipt" ACTION="Create">
      <DATE>20230515</DATE>
      <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
      <VOUCHERNUMBER>RCPT-23-01</VOUCHERNUMBER>
      <NARRATION>Received in FY23-24</NARRATION>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>Cash</LEDGERNAME>
        <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
        <AMOUNT>-3000.00</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
      <ALLLEDGERENTRIES.LIST>
        <LEDGERNAME>&#4;M/s R & S Traders</LEDGERNAME>
        <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
        <AMOUNT>3000.00</AMOUNT>
      </ALLLEDGERENTRIES.LIST>
    </VOUCHER>
  </TALLYMESSAGE>
</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

describe('Phase 5: Tally XML Cleaning, Multi-Year Running & Split Migration', () => {
  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    (window as any).lekhaDb = undefined;
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('decodes UTF-16LE XML and strips Tally &#4; control codes and bare ampersands', () => {
    const rawUtf16Text = '<?xml version="1.0" encoding="utf-16"?><ENVELOPE><NAME>&#4;A & B &#x04;Co</NAME></ENVELOPE>';
    const bodyBuf = Buffer.from(rawUtf16Text, 'utf16le');
    const bomBuf = Buffer.concat([Buffer.from([0xff, 0xfe]), bodyBuf]);
    const decoded = decodeTallyXmlBuffer(bomBuf.buffer.slice(bomBuf.byteOffset, bomBuf.byteOffset + bomBuf.byteLength));
    const cleaned = sanitizeTallyXml(decoded);
    expect(cleaned).not.toContain('&#4;');
    expect(cleaned).not.toContain('&#x04;');
    expect(cleaned).toContain('A &amp; B Co');
  });

  it('merges Master.xml + Transactions.xml, detects multiple Financial Years, and filters period XML export', () => {
    const masters = parseTallyXmlDocument(SAMPLE_MASTER_XML, 'Master.xml');
    const txns = parseTallyXmlDocument(SAMPLE_TX_XML, 'Transactions.xml');
    const merged = mergeTallyBundles([masters, txns]);

    expect(merged.groups).toHaveLength(1);
    expect(merged.ledgers.find((l) => l.name === 'M/s R & S Traders')?.openingBalancePaise).toBe(1500000);
    expect(merged.stockItems).toHaveLength(1);
    expect(merged.vouchers).toHaveLength(2);
    expect(merged.detectedYears.map((y) => y.label)).toEqual(['FY 2022-23', 'FY 2023-24']);

    const periodXml = exportToTallyXml(
      { id: 'c1', name: 'Alpha', state: 'KA', financialYearStart: '2024-04-01', financialYearEnd: '2025-03-31', booksBeginningFrom: '2022-04-01', baseCurrencySymbol: '₹' } as any,
      [],
      [
        { id: 'v1', companyId: 'c1', voucherNumber: 'OLD-1', voucherType: 'Sales', date: '2022-05-10', totalAmountPaise: 1000, entries: [] } as any,
        { id: 'v2', companyId: 'c1', voucherNumber: 'CUR-1', voucherType: 'Sales', date: '2024-06-15', totalAmountPaise: 2000, entries: [] } as any
      ],
      [],
      { scope: 'period', fromDate: '2024-04-01', toDate: '2025-03-31' }
    );
    expect(periodXml).not.toContain('OLD-1');
    expect(periodXml).toContain('CUR-1');
  });

  it('imports merged Master + Transactions in Running Books mode, skips duplicates, and splits cleanly per FY', () => {
    const filePath = buildEmptyCompany(path.join(testDir, 'ImportedCo.lekha'));
    const bundle = mergeTallyBundles([
      parseTallyXmlDocument(SAMPLE_MASTER_XML, 'Master.xml'),
      parseTallyXmlDocument(SAMPLE_TX_XML, 'Transactions.xml')
    ]);

    const db = new Database(filePath);
    db.pragma('foreign_keys = ON');
    let firstSummary: any;
    let secondSummary: any;
    try {
      firstSummary = executeTallyBundleImport(db, bundle, {
        openingFyStartDate: '2022-04-01',
        mode: 'running',
        skipDuplicateVouchers: true,
        autoCreateMissingLedgers: true
      });
      secondSummary = executeTallyBundleImport(db, bundle, {
        openingFyStartDate: '2022-04-01',
        mode: 'running',
        skipDuplicateVouchers: true,
        autoCreateMissingLedgers: true
      });

      const subGroup = db.prepare('SELECT fs_line_code, nature FROM account_groups WHERE name = ?').get('North Zone Debtors') as any;
      expect(subGroup.nature).toBe('Asset');
      expect(subGroup.fs_line_code).toBeTruthy();

      const stockMoves = db.prepare('SELECT movement_type, qty_milli FROM stock_movements').all() as any[];
      expect(stockMoves).toHaveLength(1);
      expect(stockMoves[0]).toEqual({ movement_type: 'OUT', qty_milli: 5000 });

      const fyRows = getAllFinancialYearsQuery(db);
      expect(fyRows.map((f) => f.label)).toContain('FY 2022-23');
      expect(fyRows.map((f) => f.label)).toContain('FY 2023-24');

      const opRow = db.prepare(`
        SELECT lfo.amount_paise, lfo.dr_cr
        FROM ledger_fy_opening lfo
        JOIN ledgers l ON l.id = lfo.ledger_id
        WHERE l.name = ? AND lfo.fy_id = 'fy_2022_23'
      `).get('M/s R & S Traders') as any;
      expect(opRow).toEqual({ amount_paise: 1500000, dr_cr: 'Dr' });
    } finally {
      db.close();
    }

    expect(firstSummary.vouchersImported).toBe(2);
    expect(secondSummary.vouchersImported).toBe(0);
    expect(secondSummary.vouchersSkippedDuplicate).toBe(2);

    const splitFiles = splitImportedCompanyByYears(filePath, [
      { label: 'FY 2022-23', startDate: '2022-04-01' },
      { label: 'FY 2023-24', startDate: '2023-04-01' }
    ]);
    expect(splitFiles).toHaveLength(2);

    const db22 = new Database(splitFiles[0].filePath);
    const db23 = new Database(splitFiles[1].filePath);
    try {
      const v22 = db22.prepare('SELECT voucher_number FROM vouchers').all() as any[];
      const v23 = db23.prepare('SELECT voucher_number FROM vouchers').all() as any[];
      expect(v22.map((x) => x.voucher_number)).toEqual(['INV-22-01']);
      expect(v23.map((x) => x.voucher_number)).toEqual(['RCPT-23-01']);
    } finally {
      db22.close();
      db23.close();
    }
  });

  it('TallyMigrationView analyzes dual XML files and triggers Electron atomic import', async () => {
    const mockImportTallyBundle = vi.fn().mockResolvedValue({
      success: true, groupsCreated: 1, unitsCreated: 1, stockGroupsCreated: 1, godownsCreated: 1,
      stockItemsImported: 1, ledgersImported: 2, vouchersImported: 2,
      vouchersSkippedDuplicate: 0, vouchersSkippedUnbalanced: 0, detectedYears: ['FY 2022-23', 'FY 2023-24'], warnings: []
    });
    (window as any).lekhaDb = { importTallyBundle: mockImportTallyBundle };
    const { container } = render(<TallyMigrationView />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const makeFile = (name: string, text: string) => ({ name, arrayBuffer: async () => new TextEncoder().encode(text).buffer });
    fireEvent.change(fileInput, {
      target: { files: [makeFile('Master.xml', SAMPLE_MASTER_XML), makeFile('Transactions.xml', SAMPLE_TX_XML)] }
    });

    await waitFor(() => {
      expect(screen.getByText(/Analyzed XML Bundle/i)).toBeTruthy();
    });
    expect(screen.getByText('FY 2022-23')).toBeTruthy();
    expect(screen.getByText('FY 2023-24')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Import All Analyzed Data Now/i }));

    await waitFor(() => {
      expect(mockImportTallyBundle).toHaveBeenCalledTimes(1);
    });
    expect(mockRefreshData).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Imported 2 ledgers, 1 stock items, and 2 vouchers/i)).toBeTruthy();
  });
});
