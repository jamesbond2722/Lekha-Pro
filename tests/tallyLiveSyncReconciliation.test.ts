import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import {
  extractTallyLineError,
  formatLiveSyncError,
  sanitizeTallyRawXml
} from '../electron/engine/liveTallyTransport';
import { parseTallyXmlInNode } from '../electron/engine/tallyNodeXmlParser';
import { executeTallyBundleImport } from '../electron/engine/tallyImportEngine';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { generateProfitAndLossReport } from '../electron/engine/reports/pnlReport';
import { generateBalanceSheetReport } from '../electron/engine/reports/balanceSheetReport';

const tmpDirs: string[] = [];

function createFreshCompanyDb(): Database.Database {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekha-p4-tally-'));
  tmpDirs.push(dir);
  const filePath = path.join(dir, 'reconcile.lekha');
  seedCompanyDatabase({
    filePath,
    companyName: 'Blank Shell 2026',
    state: 'Karnataka',
    stateCode: '29',
    financialYearStart: '2026-04-01',
    financialYearEnd: '2027-03-31',
    booksBeginningFrom: '2026-04-01',
    entityType: 'PROPRIETORSHIP',
    businessType: 'TRADING',
    icaiLevel: 'LEVEL_IV',
    gstScheme: 'REGULAR',
    templatesDir: path.resolve(process.cwd(), 'electron/templates'),
    migrationsDir: path.resolve(process.cwd(), 'electron/migrations')
  });
  return new Database(filePath);
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const d = tmpDirs.pop()!;
    try {
      fs.rmSync(d, { recursive: true, force: true });
    } catch {
      // ignore transient windows lock
    }
  }
});

describe('Phase 4: Tally Live Sync Hardening, FY/Ledger Linking & Zero Opening Difference Parity', () => {
  it('sanitizes illegal XML control chars/&#4; and surfaces actionable Port 9000 & Company mismatch diagnostics', () => {
    const dirty = '<ENVELOPE>\u0004\u0000<LEDGER NAME="Cash&#4; A/c"><OPENINGBALANCE>-50000</OPENINGBALANCE></LEDGER></ENVELOPE>';
    const clean = sanitizeTallyRawXml(dirty);
    expect(clean).not.toContain('\u0004');
    expect(clean).not.toContain('\u0000');
    expect(clean).not.toContain('&#4;');
    expect(clean).toContain('Cash A/c');

    const lineErr = extractTallyLineError('<RESPONSE><LINEERROR>Could not find company "Wrong Corp"</LINEERROR></RESPONSE>');
    expect(lineErr).toContain('Wrong Corp');
    expect(formatLiveSyncError(new Error(`LINEERROR: ${lineErr}`), 9000)).toMatch(/Company Name mismatch/i);
    expect(formatLiveSyncError(new Error('connect ECONNREFUSED 127.0.0.1:9000'), 9000)).toMatch(/F1 \(Help\).*Connectivity.*9000/i);
  });

  it('achieves Opening Dr === Opening Cr (₹0.00 diff), links transactions across TB/P&L/BS, and aligns FY automatically', () => {
    const db = createFreshCompanyDb();
    try {
      // Balanced Tally XML in FY 2025-26:
      // Opening Dr: Cash 50,000 + HDFC Bank 1,50,000 + Acme Buyer 1,00,000 + Stock Item 50,000 = 3,50,000
      // Opening Cr: Proprietor Capital 2,00,000 + Beta Supplier 1,00,000 + Profit & Loss A/c 50,000 = 3,50,000
      const rawXml = sanitizeTallyRawXml(`
        <ENVELOPE>
          <BODY>
            <DATA>
              <TALLYMESSAGE>
                <LEDGER NAME="Cash  In Hand&#4;"><PARENT>Cash-in-Hand</PARENT><OPENINGBALANCE>-50000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="HDFC Bank"><PARENT>Bank Accounts</PARENT><OPENINGBALANCE>-150000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Acme Buyer"><PARENT>Sundry Debtors</PARENT><OPENINGBALANCE>-100000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Proprietor Capital"><PARENT>Capital Account</PARENT><OPENINGBALANCE>200000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Beta Supplier"><PARENT>Sundry Creditors</PARENT><OPENINGBALANCE>100000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Profit &amp; Loss A/c"><PARENT></PARENT><OPENINGBALANCE>50000.00</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Local Sales"><PARENT>Sales Accounts</PARENT><OPENINGBALANCE>0</OPENINGBALANCE></LEDGER>
                <LEDGER NAME="Office Rent"><PARENT>Indirect Expenses</PARENT><OPENINGBALANCE>0</OPENINGBALANCE></LEDGER>
                <STOCKITEM NAME="LED Bulb 9W">
                  <BASEUNITS>PCS</BASEUNITS>
                  <OPENINGBALANCE>500 PCS</OPENINGBALANCE>
                  <OPENINGRATE>100.00/PCS</OPENINGRATE>
                  <OPENINGVALUE>-50000.00</OPENINGVALUE>
                </STOCKITEM>
              </TALLYMESSAGE>
              <TALLYMESSAGE>
                <VOUCHER VCHTYPE="Sales" ACTION="Create">
                  <GUID>guid-sales-001</GUID>
                  <DATE>20250515</DATE>
                  <VOUCHERNUMBER>INV-25-001</VOUCHERNUMBER>
                  <PARTYLEDGERNAME>Acme Buyer</PARTYLEDGERNAME>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Acme Buyer</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                    <AMOUNT>-25000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Local Sales</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                    <AMOUNT>25000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                </VOUCHER>
                <VOUCHER VCHTYPE="Payment" ACTION="Create">
                  <GUID>guid-pay-001</GUID>
                  <DATE>20250610</DATE>
                  <VOUCHERNUMBER>PAY-25-001</VOUCHERNUMBER>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Office Rent</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                    <AMOUNT>-5000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Cash In Hand</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                    <AMOUNT>5000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                </VOUCHER>
                <VOUCHER VCHTYPE="Journal" ACTION="Create">
                  <GUID>guid-opt-001</GUID>
                  <DATE>20250615</DATE>
                  <VOUCHERNUMBER>OPT-25-001</VOUCHERNUMBER>
                  <ISOPTIONAL>Yes</ISOPTIONAL>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Office Rent</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
                    <AMOUNT>-9000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                  <ALLLEDGERENTRIES.LIST>
                    <LEDGERNAME>Cash In Hand</LEDGERNAME>
                    <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                    <AMOUNT>9000.00</AMOUNT>
                  </ALLLEDGERENTRIES.LIST>
                </VOUCHER>
              </TALLYMESSAGE>
            </DATA>
          </BODY>
        </ENVELOPE>
      `);

      const bundle = parseTallyXmlInNode(rawXml, 'Golden Fixture');
      const pnlMaster = bundle.ledgers.find((l) => /profit/i.test(l.name));
      expect(pnlMaster?.parent).toBe('Reserves & Surplus');

      const summary = executeTallyBundleImport(db, bundle, {
        openingFyStartDate: '2025-04-01',
        mode: 'running',
        skipDuplicateVouchers: true,
        autoCreateMissingLedgers: true
      });

      expect(summary.success).toBe(true);
      expect(summary.vouchersImported).toBe(3);
      expect(summary.vouchersSkippedUnbalanced).toBe(0);

      // Active FY auto-aligned from blank 2026-27 shell to 2025-26
      expect(summary.matchedPeriod).toEqual({ fromDate: '2025-04-01', toDate: '2026-03-31' });
      const settings = db.prepare("SELECT financial_year_start, financial_year_end FROM settings WHERE id = 'current'").get() as any;
      expect(settings.financial_year_start).toBe('2025-04-01');
      expect(settings.financial_year_end).toBe('2026-03-31');

      // Opening Balance Parity: Opening Dr === Opening Cr (₹0.00 difference!)
      expect(summary.openingReconciliation?.openingDrPaise).toBe(35_000_000);
      expect(summary.openingReconciliation?.openingCrPaise).toBe(35_000_000);
      expect(summary.openingReconciliation?.openingDiffPaise).toBe(0);

      // Trial Balance has real period movement (25,000 + 5,000 = 30,000; optional 9,000 excluded)
      const tb = generateTrialBalanceReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
      expect(tb.isBalanced).toBe(true);
      expect(tb.totalOpeningDrPaise).toBe(35_000_000);
      expect(tb.totalOpeningCrPaise).toBe(35_000_000);
      expect(tb.totalDebitPaise).toBe(3_000_000);
      expect(tb.totalCreditPaise).toBe(3_000_000);

      // P&L Net Profit (25,000 sales - 5,000 rent = 20,000) matches Balance Sheet Net Profit
      const pnl = generateProfitAndLossReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
      const bs = generateBalanceSheetReport(db, { fromDate: '2025-04-01', toDate: '2026-03-31' });
      expect(pnl.netProfitPaise).toBe(2_000_000);
      expect(bs.liabilities.netProfitPaise).toBe(pnl.netProfitPaise);
      expect(bs.liabilities.openingDiffPaise).toBe(0);
      expect(bs.assets.totalAssetsPaise).toBe(bs.liabilities.totalLiabilitiesPaise);
      expect(bs.differencePaise).toBe(0);
      expect(bs.isBalanced).toBe(true);
    } finally {
      db.close();
    }
  });
});
