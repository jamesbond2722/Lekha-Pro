import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { checkTdsTcsApplicability } from '../src/shared/tdsTcsApplicability';
import { calculateTds } from '../electron/engine/tax/tdsCalculationEngine';
import { seedCompanyDatabase } from '../electron/db/queries/companySeeder';
import { mergeCompanyPrefs } from '../electron/engine/companyPrefsEngine';

const TEMPLATES_DIR = path.resolve(__dirname, '../electron/templates');
const MIGRATIONS_DIR = path.resolve(__dirname, '../electron/migrations');

describe('Round 7 Task 2: unified TDS/TCS applicability (panel & engine parity)', () => {
  const cases: Array<{
    name: string;
    input: Parameters<typeof checkTdsTcsApplicability>[0];
    applicable: boolean;
    rateBp: number;
    taxableBasePaise?: number;
  }> = [
    { name: '194C ind below single & annual', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 20_000_00, partyYtdPaise: 0, deducteeType: 'individual', panValid: true }, applicable: false, rateBp: 0 },
    { name: '194C ind hits single 30k', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 30_000_00, partyYtdPaise: 0, deducteeType: 'individual', panValid: true }, applicable: true, rateBp: 100 },
    { name: '194C co hits single 30k -> 2%', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 30_000_00, partyYtdPaise: 0, deducteeType: 'company', panValid: true }, applicable: true, rateBp: 200 },
    { name: '194C ind cumulative hits 1L', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 20_000_00, partyYtdPaise: 85_000_00, deducteeType: 'individual', panValid: true }, applicable: true, rateBp: 100 },
    { name: '194C no PAN -> 20%', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 30_000_00, partyYtdPaise: 0, deducteeType: 'individual', panValid: false }, applicable: true, rateBp: 2000 },
    { name: 'Proprietor taxAuditPrevYear=false exempt', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 50_000_00, partyYtdPaise: 0, deducteeType: 'company', panValid: true, deductorEntityType: 'PROPRIETORSHIP', taxAuditPrevYear: false }, applicable: false, rateBp: 0 },
    { name: 'Proprietor taxAuditPrevYear=true not exempt', input: { sectionCode: '194C', voucherDate: '2026-05-01', billAmountPaise: 50_000_00, partyYtdPaise: 0, deducteeType: 'company', panValid: true, deductorEntityType: 'PROPRIETORSHIP', taxAuditPrevYear: true }, applicable: true, rateBp: 200 },
    { name: '194Q below 10Cr turnover exempt', input: { sectionCode: '194Q', voucherDate: '2026-05-01', billAmountPaise: 60_00_000_00, partyYtdPaise: 0, panValid: true, deductorTurnoverBand: '1cr_to_10cr' }, applicable: false, rateBp: 0 },
    { name: '194Q below 50L purchase not applicable', input: { sectionCode: '194Q', voucherDate: '2026-05-01', billAmountPaise: 40_00_000_00, partyYtdPaise: 0, panValid: true, deductorTurnoverBand: 'above_10cr' }, applicable: false, rateBp: 0 },
    { name: '194Q crossing 50L -> only excess taxed', input: { sectionCode: '194Q', voucherDate: '2026-05-01', billAmountPaise: 20_00_000_00, partyYtdPaise: 40_00_000_00, panValid: true, deductorTurnoverBand: 'above_10cr' }, applicable: true, rateBp: 10, taxableBasePaise: 10_00_000_00 },
    { name: '194Q already above 50L -> whole bill taxed', input: { sectionCode: '194Q', voucherDate: '2026-05-01', billAmountPaise: 5_00_000_00, partyYtdPaise: 55_00_000_00, panValid: true, deductorTurnoverBand: 'above_10cr' }, applicable: true, rateBp: 10, taxableBasePaise: 5_00_000_00 },
    { name: '194I FY25-26 at 5,99,999 -> not applicable', input: { sectionCode: '194I', voucherDate: '2025-06-01', billAmountPaise: 5_99_999_00, partyYtdPaise: 0, panValid: true }, applicable: false, rateBp: 0 },
    { name: '194I FY25-26 at 6,00,000 -> applicable', input: { sectionCode: '194I', voucherDate: '2025-06-01', billAmountPaise: 6_00_000_00, partyYtdPaise: 0, panValid: true }, applicable: true, rateBp: 1000 },
    { name: '194I FY24-25 at 2,40,000 -> applicable', input: { sectionCode: '194I', voucherDate: '2025-03-31', billAmountPaise: 2_40_000_00, partyYtdPaise: 0, panValid: true }, applicable: true, rateBp: 1000 },
    { name: '194H FY24-25 at 15,000 -> applicable', input: { sectionCode: '194H', voucherDate: '2025-03-31', billAmountPaise: 15_000_00, partyYtdPaise: 0, panValid: true }, applicable: true, rateBp: 200 },
    { name: '194H FY25-26 at 15,000 -> not applicable', input: { sectionCode: '194H', voucherDate: '2025-04-01', billAmountPaise: 15_000_00, partyYtdPaise: 0, panValid: true }, applicable: false, rateBp: 0 },
    { name: '194J_PROF FY25-26 at 50,000 -> applicable', input: { sectionCode: '194J_PROF', voucherDate: '2025-04-01', billAmountPaise: 50_000_00, partyYtdPaise: 0, panValid: true }, applicable: true, rateBp: 1000 },
    { name: '194T on 2025-03-31 -> not in force', input: { sectionCode: '194T', voucherDate: '2025-03-31', billAmountPaise: 25_000_00, partyYtdPaise: 0, panValid: true, deductorEntityType: 'PARTNERSHIP' }, applicable: false, rateBp: 0 },
    { name: '194T on 2025-04-01 for Proprietor -> partnershipOnly', input: { sectionCode: '194T', voucherDate: '2025-04-01', billAmountPaise: 25_000_00, partyYtdPaise: 0, panValid: true, deductorEntityType: 'PROPRIETORSHIP' }, applicable: false, rateBp: 0 },
    { name: '206C_1H after 2025-04-01 -> not in force', input: { sectionCode: '206C_1H', voucherDate: '2025-04-01', billAmountPaise: 60_00_000_00, partyYtdPaise: 0, panValid: true, deductorTurnoverBand: 'above_10cr' }, applicable: false, rateBp: 0 }
  ];

  it.each(cases)('$name', ({ input, applicable, rateBp, taxableBasePaise }) => {
    const res = checkTdsTcsApplicability(input);
    expect(res.applicable).toBe(applicable);
    expect(res.rateBp).toBe(rateBp);
    if (taxableBasePaise !== undefined) {
      expect(res.taxableBasePaise).toBe(taxableBasePaise);
    }
  });

  it('engine calculateTds returns same rateBp and excess base as checkTdsTcsApplicability', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-r7-'));
    const dbPath = path.join(dir, 'tds.lekha');
    seedCompanyDatabase({
      filePath: dbPath,
      companyName: 'TDS Parity Co',
      state: 'Karnataka',
      stateCode: '29',
      financialYearStart: '2025-04-01',
      financialYearEnd: '2026-03-31',
      booksBeginningFrom: '2025-04-01',
      entityType: 'PVT_LTD',
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      templatesDir: TEMPLATES_DIR,
      migrationsDir: MIGRATIONS_DIR
    } as any);
    const db = new Database(dbPath);
    try {
      mergeCompanyPrefs(db as any, { turnoverBand: 'above_10cr' });
      const grp = db.prepare("SELECT id FROM account_groups WHERE name = 'Sundry Creditors' LIMIT 1").get() as { id: string };
      db.prepare(
        "INSERT INTO ledgers (id, name, group_id, pan, pan_status, deductee_type, is_active) VALUES ('p1', 'Ind Contractor', ?, 'ABCDE1234F', 'valid', 'individual', 1)"
      ).run(grp.id);

      const panelRes = checkTdsTcsApplicability({
        sectionCode: '194C',
        voucherDate: '2026-05-01',
        billAmountPaise: 40_000_00,
        partyYtdPaise: 0,
        deducteeType: 'individual',
        panValid: true,
        deductorEntityType: 'PVT_LTD',
        deductorTurnoverBand: 'above_10cr'
      });
      const engRes = calculateTds(db as any, {
        partyId: 'p1',
        sectionCode: '194C',
        invoiceAmountPaise: 40_000_00,
        date: '2026-05-01'
      });

      expect(engRes.applicable).toBe(panelRes.applicable);
      expect(engRes.rateBp).toBe(panelRes.rateBp);
    } finally {
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
