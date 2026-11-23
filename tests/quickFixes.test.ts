import { describe, it, expect } from 'vitest';
import {
  getFinancialYearCode,
  generateStandardVoucherNumber
} from '../src/utils/voucherNumberHelper';
import { getEmptyBackupData } from '../src/services/storage';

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
    expect(emptyData.stockItems).toHaveLength(0);
    expect(emptyData.pluginSettings).toBeDefined();
  });
});
