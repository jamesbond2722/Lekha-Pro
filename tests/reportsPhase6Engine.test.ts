import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries';
import { postVoucher } from '../electron/engine/postVoucher';
import {
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport
} from '../electron/engine/reports/icaiReports';

describe('Phase 6 Reports: Comparative Prior Period & ICAI P&L Expense Classification', () => {
  const testDir = path.resolve(__dirname, '../temp_test_phase6_reports');

  beforeEach(() => {
    if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  it('populates real previousAmountPaise across FY boundary and categorizes EMP, DEP, FIN in ICAI P&L', () => {
    const dbPath = path.join(testDir, `comp_test_${Date.now()}.lekha`);
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'Comparative Trading Co',
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2026-04-01',
      financialYearEnd: '2027-03-31',
      booksBeginningFrom: '2025-04-01',
      entityType: 'PROPRIETORSHIP',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Amit Shah'
    });

    const db = new Database(dbPath);
    try {
      const cashId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Cash'").get() as any).id;
      const salesId = (db.prepare("SELECT id FROM ledgers WHERE name = 'Sales'").get() as any).id;
      const expGrpId = (db.prepare("SELECT id FROM account_groups WHERE name = 'Indirect Expenses'").get() as any).id;

      db.prepare(`
        INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active)
        VALUES
          ('led_sal', 'Staff Salaries', ?, 0, 'Dr', 1),
          ('led_dep', 'Machinery Depreciation', ?, 0, 'Dr', 1),
          ('led_fin', 'Bank Interest Paid', ?, 0, 'Dr', 1)
      `).run(expGrpId, expGrpId, expGrpId);

      // Previous FY 2025-26: Sales ₹2,00,000, Salaries ₹30,000
      postVoucher(db, {
        voucherTypeId: '',
        voucherType: 'Sales',
        date: '2025-08-10',
        entries: [
          { ledgerId: cashId, type: 'Dr', amountPaise: 20000000 },
          { ledgerId: salesId, type: 'Cr', amountPaise: 20000000 }
        ]
      });
      postVoucher(db, {
        voucherTypeId: '',
        voucherType: 'Payment',
        date: '2025-09-10',
        entries: [
          { ledgerId: 'led_sal', type: 'Dr', amountPaise: 3000000 },
          { ledgerId: cashId, type: 'Cr', amountPaise: 3000000 }
        ]
      });

      // Current FY 2026-27: Sales ₹4,00,000, Salaries ₹50,000, Depreciation ₹10,000, Bank Interest ₹5,000
      postVoucher(db, {
        voucherTypeId: '',
        voucherType: 'Sales',
        date: '2026-06-15',
        entries: [
          { ledgerId: cashId, type: 'Dr', amountPaise: 40000000 },
          { ledgerId: salesId, type: 'Cr', amountPaise: 40000000 }
        ]
      });
      postVoucher(db, {
        voucherTypeId: '',
        voucherType: 'Payment',
        date: '2026-07-01',
        entries: [
          { ledgerId: 'led_sal', type: 'Dr', amountPaise: 5000000 },
          { ledgerId: 'led_dep', type: 'Dr', amountPaise: 1000000 },
          { ledgerId: 'led_fin', type: 'Dr', amountPaise: 500000 },
          { ledgerId: cashId, type: 'Cr', amountPaise: 6500000 }
        ]
      });

      const pnl = generateIcaiProfitAndLossReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
      const revLine = pnl.lines.find((l) => l.lineCode === 'PL.I.REV')!;
      const empLine = pnl.lines.find((l) => l.lineCode === 'PL.IV.EMP')!;
      const depLine = pnl.lines.find((l) => l.lineCode === 'PL.IV.DEP')!;
      const finLine = pnl.lines.find((l) => l.lineCode === 'PL.IV.FIN')!;

      expect(revLine.currentAmountPaise).toBe(40000000);
      expect(revLine.previousAmountPaise).toBe(20000000);
      expect(empLine.currentAmountPaise).toBe(5000000);
      expect(empLine.previousAmountPaise).toBe(3000000);
      expect(empLine.ledgers).toEqual([
        expect.objectContaining({ name: 'Staff Salaries', amountPaise: 5000000 })
      ]);
      expect(depLine.currentAmountPaise).toBe(1000000);
      expect(finLine.currentAmountPaise).toBe(500000);
      expect(pnl.netProfitPaise).toBe(33500000);

      const bs = generateIcaiBalanceSheetReport(db, { fromDate: '2026-04-01', toDate: '2027-03-31' });
      expect(bs.isBalanced).toBe(true);
      const assetTot = bs.lines.find((l) => l.lineCode === 'BS.A.TOT')!;
      expect(assetTot.previousAmountPaise).toBeGreaterThan(0);
    } finally {
      db.close();
    }
  });
});
