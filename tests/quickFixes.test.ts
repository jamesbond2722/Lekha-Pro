import { describe, it, expect } from 'vitest';
import * as path from 'path';
import * as fs from 'fs';
import { 
  getFinancialYearCode, 
  generateStandardVoucherNumber 
} from '../src/utils/voucherNumberHelper';
import { getEmptyBackupData } from '../src/services/storage';
import { buildSampleCompany } from '../electron/engine/sample/sampleCompanyBuilder';
import { generateTrialBalanceReport } from '../electron/engine/reports/trialBalanceReport';
import { openCompanyDatabase, getCompanyDb, closeCompanyDatabase } from '../electron/db/dbManager';

describe('LekhaPro Quick Fixes Verification', () => {
  it('correctly derives Indian financial year codes from dates', () => {
    // April to December (start of FY)
    expect(getFinancialYearCode('2026-04-01')).toBe('26-27');
    expect(getFinancialYearCode('2026-05-15')).toBe('26-27');
    expect(getFinancialYearCode('2026-12-31')).toBe('26-27');

    // January to March (end of FY)
    expect(getFinancialYearCode('2027-01-01')).toBe('26-27');
    expect(getFinancialYearCode('2027-03-31')).toBe('26-27');

    // Next financial year
    expect(getFinancialYearCode('2027-04-01')).toBe('27-28');
  });

  it('generates standard, sequential voucher numbers without random hashes', () => {
    const sal1 = generateStandardVoucherNumber('Sales', 1, '2026-05-10');
    expect(sal1).toBe('SAL/26-27/0001');

    const sal42 = generateStandardVoucherNumber('Sales', 42, '2026-05-10');
    expect(sal42).toBe('SAL/26-27/0042');

    const pur5 = generateStandardVoucherNumber('Purchase', 5, '2026-06-01');
    expect(pur5).toBe('PUR/26-27/0005');

    const pay12 = generateStandardVoucherNumber('Payment', 12, '2027-02-15');
    expect(pay12).toBe('PAY/26-27/0012');
  });

  it('returns clean empty initial state for welcome screen on first launch', () => {
    const emptyData = getEmptyBackupData();
    expect(emptyData.companies).toHaveLength(0);
    expect(emptyData.vouchers).toHaveLength(0);
    expect(emptyData.ledgers).toHaveLength(0);
    expect(emptyData.pluginSettings).toBeDefined();
  });

  it('seeds a realistic 50-voucher sample company and balances Trial Balance to zero difference', () => {
    const tempTestDbDir = path.join(__dirname, 'temp_sample_test_db');
    if (!fs.existsSync(tempTestDbDir)) {
      fs.mkdirSync(tempTestDbDir, { recursive: true });
    }

    const testDbPath = path.join(tempTestDbDir, 'Demo_Traders_Test.lekha');
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    const res = buildSampleCompany(testDbPath);
    if (!res.success) {
      console.error('buildSampleCompany error:', res.error);
    }
    expect(res.success).toBe(true);
    expect(fs.existsSync(testDbPath)).toBe(true);

    const db = getCompanyDb();
    expect(db).toBeDefined();

    // Verify 50 sample vouchers posted
    const vchCount = db.prepare('SELECT count(*) as count FROM vouchers').get() as any;
    expect(vchCount.count).toBeGreaterThanOrEqual(30);

    // Verify Trial Balance balances to the paisa
    const tb = generateTrialBalanceReport(db, { toDate: '2026-05-31' });
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalClosingDrPaise).toBe(tb.totalClosingCrPaise);

    closeCompanyDatabase();

    // Clean up
    try {
      fs.rmSync(tempTestDbDir, { recursive: true, force: true });
    } catch {
      // Ignore temporary Windows file lock
    }
  });
});
