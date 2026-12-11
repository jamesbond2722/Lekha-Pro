import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import {
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport
} from '../electron/engine/reports/icaiReports';
import { runCompanySelfCheck } from '../electron/db/queries/companySelfCheck';

const testDir = path.resolve(__dirname, '../temp_test_entity_formats');
const templatesDir = path.resolve(__dirname, '../electron/templates');
const migrationsDir = path.resolve(__dirname, '../electron/migrations');

describe('U6 follow-up: multi-format system group mapping across entity types', () => {
  beforeAll(() => {
    fs.mkdirSync(testDir, { recursive: true });
  });

  afterAll(() => {
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    } catch {}
  });

  const cases: Array<{ entityType: string; expectedFormat: string }> = [
    { entityType: 'PVT_LTD', expectedFormat: 'SCHEDULE_III' },
    { entityType: 'CHARITABLE_TRUST', expectedFormat: 'TRUST_IE' },
    { entityType: 'EDU_TRUST', expectedFormat: 'TRUST_IE' },
    { entityType: 'SECTION_8', expectedFormat: 'TRUST_IE' },
    { entityType: 'COOP_SOCIETY', expectedFormat: 'SOCIETY_COOP' },
    { entityType: 'HOUSING_SOCIETY', expectedFormat: 'SOCIETY_COOP' }
  ];

  for (const { entityType, expectedFormat } of cases) {
    it(`creates ${entityType} cleanly with zero unmapped groups under ${expectedFormat}`, () => {
      const filePath = path.join(testDir, `${entityType.toLowerCase()}.lekha`);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

      const res = seedCompanyDatabase({
        filePath,
        companyName: `Test ${entityType}`,
        state: 'Maharashtra',
        stateCode: '27',
        financialYearStart: '2026-04-01',
        financialYearEnd: '2027-03-31',
        booksBeginningFrom: '2026-04-01',
        entityType: entityType as any,
        businessType: 'SERVICE',
        icaiLevel: 'LEVEL_IV',
        gstScheme: 'UNREGISTERED',
        templatesDir,
        migrationsDir
      });
      expect(res.success).toBe(true);

      const db = new Database(filePath, { readonly: true });
      try {
        const selfCheck = runCompanySelfCheck(db, expectedFormat);
        expect(selfCheck.passed).toBe(true);
        expect(selfCheck.errors).toHaveLength(0);

        const bs = generateIcaiBalanceSheetReport(db, { toDate: '2027-03-31' });
        expect(bs.formatCode).toBe(expectedFormat);
        expect(bs.isBalanced).toBe(true);
        expect(bs.unmappedAccounts).toHaveLength(0);

        const pl = generateIcaiProfitAndLossReport(db, {
          fromDate: '2026-04-01',
          toDate: '2027-03-31'
        });
        expect(pl.formatCode).toBe(expectedFormat);
      } finally {
        db.close();
      }
    });
  }
});
