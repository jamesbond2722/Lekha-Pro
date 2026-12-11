// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';
import { getAllVouchersQuery } from '../electron/db/queries/voucherQueries';
import { parseTallyXmlDocument } from '../src/services/tallyXmlParser';
import { TallyMigrationView } from '../src/components/utilities/TallyMigrationView';
import { BalanceSheetView } from '../src/components/reports/BalanceSheetView';

const testDir = path.resolve(__dirname, '../temp_test_phase7');

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'shohib enterprises',
      financialYearStart: '2024-04-01',
      financialYearEnd: '2025-03-31',
      state: 'Karnataka'
    },
    groups: [
      { id: 'grp_sd', name: 'Sundry Debtors', nature: 'Asset', fsLineCode: 'BS.A.C.TR' }
    ],
    ledgers: [],
    vouchers: [],
    stockItems: [],
    periodFrom: '2024-04-01',
    periodTo: '2025-03-31',
    currentDate: '2025-03-31',
    setActiveView: vi.fn(),
    setIsPeriodModalOpen: vi.fn(),
    openTab: vi.fn(),
    saveLedger: vi.fn(),
    saveVoucher: vi.fn(),
    refreshData: vi.fn().mockResolvedValue(undefined)
  })
}));

function buildSeededCompany(filePath: string) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  seedCompanyDatabase({
    filePath,
    companyName: 'shohib enterprises',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2022-04-01',
    financialYearEnd: '2023-03-31',
    booksBeginningFrom: '2022-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'UNREGISTERED',
    templatesDir: path.resolve(__dirname, '../electron/templates'),
    migrationsDir: path.resolve(__dirname, '../electron/migrations')
  } as any);
  return filePath;
}

const KSPCB_MASTER_XML = `<?xml version="1.0" encoding="utf-8"?>
<ENVELOPE><BODY><IMPORTDATA>
  <REQUESTDESC><STATICVARIABLES><SVCURRENTCOMPANY>KSPCB 01.04.22 TO 31.03.23</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC>
  <REQUESTDATA>
    <TALLYMESSAGE>
      <COMPANY NAME="KSPCB 01.04.22 TO 31.03.23">
        <MAILINGNAME>Karnataka State Pollution Control Board</MAILINGNAME>
        <STATENAME>Karnataka</STATENAME>
        <GSTREGISTRATIONNUMBER>29AAAAA0000A1Z5</GSTREGISTRATIONNUMBER>
        <INCOMETAXNUMBER>AAAAA0000A</INCOMETAXNUMBER>
        <ADDRESS.LIST><ADDRESS>Parisara Bhavan, Bengaluru</ADDRESS></ADDRESS.LIST>
        <PHONENUMBER>080-25589112</PHONENUMBER>
        <EMAIL>accounts@kspcb.gov.in</EMAIL>
        <BOOKSFROM>20220401</BOOKSFROM>
      </COMPANY>
      <GROUP NAME="Grant-in-Aid Reserves"><PARENT>Primary</PARENT><ISREVENUE>No</ISREVENUE><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE></GROUP>
      <GROUP NAME="Regional Security Deposits"><PARENT>Primary</PARENT><ISREVENUE>No</ISREVENUE><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE></GROUP>
      <LEDGER NAME="State Grant Fund"><PARENT>Grant-in-Aid Reserves</PARENT><OPENINGBALANCE>50000.00</OPENINGBALANCE></LEDGER>
      <LEDGER NAME="Electricity Security Deposit"><PARENT>Regional Security Deposits</PARENT><OPENINGBALANCE>-50000.00</OPENINGBALANCE></LEDGER>
      <LEDGER NAME="Canara Bank A/c"><PARENT>Bank Accounts</PARENT><OPENINGBALANCE>0</OPENINGBALANCE></LEDGER>
      <VOUCHER VCHTYPE="Payment" ACTION="Create">
        <DATE>20220615</DATE>
        <VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>
        <VOUCHERNUMBER>PMT-22-9</VOUCHERNUMBER>
        <NARRATION>Paid security deposit</NARRATION>
        <ALLLEDGERENTRIES.LIST><LEDGERNAME>Electricity Security Deposit</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-5000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
        <ALLLEDGERENTRIES.LIST><LEDGERNAME>Canara Bank A/c</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>5000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
      </VOUCHER>
    </TALLYMESSAGE>
  </REQUESTDATA>
</IMPORTDATA></BODY></ENVELOPE>`;

describe('Phase 7: Company Mismatch, Unmapped Account Mapping & DayBook Particulars', () => {
  beforeEach(() => {
    fs.mkdirSync(testDir, { recursive: true });
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    (window as any).lekhaDb = undefined;
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('parses full company metadata, maps custom Tally primary groups with 0 unmapped accounts, balances T-format, and populates DayBook party_name', () => {
    const bundle = parseTallyXmlDocument(KSPCB_MASTER_XML, 'Master.xml');
    expect(bundle.companyName).toBe('KSPCB 01.04.22 TO 31.03.23');
    expect(bundle.companyProfile?.gstin).toBe('29AAAAA0000A1Z5');
    expect(bundle.companyProfile?.pan).toBe('AAAAA0000A');
    expect(bundle.companyProfile?.address).toContain('Bengaluru');

    const dbPath = buildSeededCompany(path.join(testDir, 'company.lekha'));
    const db = new Database(dbPath);
    db.pragma('foreign_keys = ON');
    try {
      const mastersSummary = executeTallyBundleImport(db, bundle, {
        openingFyStartDate: '2022-04-01',
        mode: 'running',
        skipDuplicateVouchers: true,
        autoCreateMissingLedgers: false,
        updateCompanyProfile: true,
        mastersOnly: true
      });
      expect(mastersSummary.vouchersImported).toBe(0);
      expect(mastersSummary.unmappedCount).toBe(0);

      const settings = db.prepare("SELECT company_name, gstin, pan_number, address FROM settings WHERE id = 'current'").get() as any;
      expect(settings.company_name).toBe('KSPCB 01.04.22 TO 31.03.23');
      expect(settings.gstin).toBe('29AAAAA0000A1Z5');
      expect(settings.pan_number).toBe('AAAAA0000A');

      const fullSummary = executeTallyBundleImport(db, bundle, {
        openingFyStartDate: '2022-04-01',
        mode: 'running',
        skipDuplicateVouchers: true,
        autoCreateMissingLedgers: false
      });
      expect(fullSummary.vouchersImported).toBe(1);
      expect(fullSummary.unmappedCount).toBe(0);

      const bs = generateBalanceSheetReport(db, { fromDate: '2022-04-01', toDate: '2023-03-31' });
      expect(bs.isBalanced).toBe(true);
      expect(bs.assets.otherAssetsPaise).toBeGreaterThan(0);

      const vouchers = getAllVouchersQuery(db);
      expect(vouchers).toHaveLength(1);
      expect(vouchers[0].party_name).toBe('Electricity Security Deposit');
      expect(vouchers[0].entries).toHaveLength(2);
    } finally {
      db.close();
    }
  });

  it('shows Company Name Mismatch guard & two-step Masters import button in TallyMigrationView', async () => {
    const mockImport = vi.fn().mockResolvedValue({
      success: true, groupsCreated: 2, unitsCreated: 0, stockGroupsCreated: 0, godownsCreated: 0,
      stockItemsImported: 0, ledgersImported: 3, vouchersImported: 0, vouchersSkippedDuplicate: 0,
      vouchersSkippedUnbalanced: 0, detectedYears: [], unmappedCount: 0, warnings: []
    });
    (window as any).lekhaDb = { importTallyBundle: mockImport };

    const { container } = render(<TallyMigrationView />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [{ name: 'Master.xml', arrayBuffer: async () => new TextEncoder().encode(KSPCB_MASTER_XML).buffer }] }
    });

    await waitFor(() => expect(screen.getByText(/Company Name Mismatch/i)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Step 1: Import \/ Update Masters Only/i }));
    await waitFor(() => expect(mockImport).toHaveBeenCalledTimes(1));
    expect(mockImport.mock.calls[0][1].mastersOnly).toBe(true);
    expect(mockImport.mock.calls[0][1].companyAction).toBe('create_new');
  });

  it('opens UnmappedAccountsModal when clicking View Unmapped List on Balance Sheet', async () => {
    (window as any).lekhaDb = {
      reports: {
        balanceSheet: vi.fn().mockResolvedValue({
          success: true,
          data: {
            liabilities: { capitalAccountPaise: 0, capitalItems: [], netProfitPaise: 0, openingDiffPaise: 0, loansLiabilityPaise: 0, sundryCreditorsPaise: 0, dutiesAndTaxesPaise: 0, totalLiabilitiesPaise: 0 },
            assets: { fixedAssetsPaise: 0, investmentsPaise: 0, closingStockPaise: 0, sundryDebtorsPaise: 0, bankAccountsPaise: 0, cashInHandPaise: 0, dutiesAndTaxesItcPaise: 0, totalAssetsPaise: 0 },
            differencePaise: 0, isBalanced: true
          }
        }),
        icaiBalanceSheet: vi.fn().mockResolvedValue({
          success: true,
          data: {
            formatCode: 'ICAI_NCE', asAtDate: '2025-03-31', lines: [],
            totalEquityAndLiabilitiesPaise: 0, totalAssetsPaise: 0, differencePaise: 0, isBalanced: true,
            unmappedAccounts: [{ id: 'led_x', name: 'Old Suspense Ledger', type: 'ledger', reason: 'Under Suspense A/c' }]
          }
        })
      }
    };

    render(<BalanceSheetView />);
    await waitFor(() => expect(screen.getByText(/Unmapped Accounts: 1/i)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /View Unmapped List/i }));
    expect(await screen.findByRole('dialog', { name: /Unmapped Accounts/i })).toBeTruthy();
    expect(screen.getByText('Old Suspense Ledger')).toBeTruthy();
  });
});
