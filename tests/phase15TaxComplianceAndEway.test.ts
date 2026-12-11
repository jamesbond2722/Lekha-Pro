import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateEwayBillJson } from '../electron/engine/gst/ewayAndEinvoiceEngine';
import { getAllVouchersQuery } from '../electron/db/queries/voucherQueries';
import { recordTdsChallan, getTdsChallansByQuarter } from '../electron/engine/tax/tdsChallanAndReturnsEngine';
import { getComplianceCalendar, markComplianceFiled } from '../electron/engine/tax/complianceEngine';

describe('Phase 15 Engine: Migration 021, Transport E-Way JSON, TDS Challans & Compliance Calendar', () => {
  const testDir = path.resolve(__dirname, '../temp_test_phase15_db');
  const testDbPath = path.join(testDir, 'Phase15_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEFAULT_COMPANY.id, DEFAULT_COMPANY.name, DEFAULT_COMPANY.gstin, DEFAULT_COMPANY.state, DEFAULT_COMPANY.stateCode,
      DEFAULT_COMPANY.financialYearStart, DEFAULT_COMPANY.financialYearEnd, DEFAULT_COMPANY.booksBeginningFrom, DEFAULT_COMPANY.baseCurrencySymbol
    );

    for (const g of DEFAULT_GROUPS) {
      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(
        g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0
      );
    }
    for (const l of DEFAULT_LEDGERS) {
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
        l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType, l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0
      );
    }
    db.prepare(`INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at) VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`).run();
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('persists transporter/vehicle/EWB fields, exports E-Way JSON, lists ALL TDS challans & stores compliance filings', () => {
    const db = getCompanyDb();
    const cust = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_sundry_debtors') || DEFAULT_LEDGERS[0];
    const sales = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_sales_accounts') || DEFAULT_LEDGERS[1];

    const res = postVoucher(db, {
      id: 'v_p15_eway',
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-06-15',
      partyLedgerId: cust.id,
      transporterId: '29AABCT1234F1Z5',
      vehicleNumber: 'KA01AB9876',
      distanceKm: 185,
      ewayBillNo: '141009887766',
      entries: [
        { ledgerId: cust.id, type: 'Dr', amountPaise: 6000000 },
        { ledgerId: sales.id, type: 'Cr', amountPaise: 6000000 }
      ]
    });
    expect(res.success).toBe(true);

    const hydrated = getAllVouchersQuery(db).find((v) => v.id === 'v_p15_eway');
    expect(hydrated.vehicle_number).toBe('KA01AB9876');
    expect(hydrated.distance_km).toBe(185);
    expect(hydrated.eway_bill_no).toBe('141009887766');

    const eway = generateEwayBillJson(db, 'v_p15_eway');
    expect(eway.billLists[0].vehicleNo).toBe('KA01AB9876');
    expect(eway.billLists[0].transporterId).toBe('29AABCT1234F1Z5');
    expect(eway.billLists[0].transDistance).toBe('185');

    recordTdsChallan(db, { challanNo: 'CHN-009', bsrCode: '0510321', date: '2024-05-06', sectionCode: '194C', amountPaise: 150000, filingQuarter: 'Q1' });
    expect(getTdsChallansByQuarter(db, 'ALL').length).toBe(1);

    const calBefore = getComplianceCalendar(db, { fyStartYear: 2024, asOfDate: '2024-06-25' });
    const gstr1Apr = calBefore.find((c) => c.id === 'gstr1_2024_Apr')!;
    expect(gstr1Apr.dueDate).toBe('2024-05-11');
    expect(gstr1Apr.status).toBe('OVERDUE');

    markComplianceFiled(db, {
      id: gstr1Apr.id,
      category: gstr1Apr.category,
      title: gstr1Apr.title,
      period: gstr1Apr.period,
      dueDate: gstr1Apr.dueDate,
      filedOn: '2024-05-10',
      ackNumber: 'ARN-998877'
    });

    const calAfter = getComplianceCalendar(db, { fyStartYear: 2024, asOfDate: '2024-06-25' });
    expect(calAfter.find((c) => c.id === 'gstr1_2024_Apr')?.status).toBe('FILED');
    expect(calAfter.find((c) => c.id === 'gstr1_2024_Apr')?.ackNumber).toBe('ARN-998877');
  });
});
