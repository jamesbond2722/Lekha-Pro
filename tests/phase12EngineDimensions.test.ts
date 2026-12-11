import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { postVoucher } from '../electron/engine/postVoucher';
import { getPendingBillsForLedger, getBillsOutstandingReport } from '../electron/engine/vouchers/billTrackingEngine';
import { createCostCentre, getCostCentreSummary, listCostCategories, listCostCentres } from '../electron/engine/vouchers/costCentreEngine';
import { getAllVouchersQuery } from '../electron/db/queries/voucherQueries';
import { executeReport } from '../electron/engine/reports';

describe('Phase 12: Engine Bill Tracking, Charges, Round-off & Cost Centres', () => {
  const testDir = path.resolve(__dirname, '../temp_test_phase12_db');
  const testDbPath = path.join(testDir, 'Phase12_Test.lekha');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      DEFAULT_COMPANY.id,
      DEFAULT_COMPANY.name,
      DEFAULT_COMPANY.gstin,
      DEFAULT_COMPANY.state,
      DEFAULT_COMPANY.stateCode,
      DEFAULT_COMPANY.financialYearStart,
      DEFAULT_COMPANY.financialYearEnd,
      DEFAULT_COMPANY.booksBeginningFrom,
      DEFAULT_COMPANY.baseCurrencySymbol
    );

    for (const g of DEFAULT_GROUPS) {
      db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`).run(
        g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0
      );
    }
    for (const u of DEFAULT_UNITS) {
      db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES (?, ?, ?, ?)`).run(
        u.id, u.name, u.symbol, u.decimalPlaces
      );
    }
    for (const l of DEFAULT_LEDGERS) {
      db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent, gstin, state, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType,
        l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0,
        l.gstin ?? null, l.state ?? null, l.stateCode ?? null
      );
    }

    db.prepare(`
      INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
      VALUES ('fy_2024_25', 'FY 2024-25', '2024-04-01', '2025-03-31', 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run();
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true });
  });

  it('persists NewRef/AgstRef bills, ignores Optional bills, allocates Cost Centres & executes both new reports', () => {
    const db = getCompanyDb();
    const party = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_sundry_debtors') || DEFAULT_LEDGERS[0];
    const sales = DEFAULT_LEDGERS.find((l) => l.groupId === 'grp_sales_accounts') || DEFAULT_LEDGERS[1];
    const cash = DEFAULT_LEDGERS.find((l) => l.isBankOrCash) || DEFAULT_LEDGERS[2];

    const cc = createCostCentre(db, { name: 'Mumbai Branch', kind: 'branch' });
    expect(listCostCategories(db).length).toBeGreaterThanOrEqual(1);
    expect(listCostCentres(db).some((c) => c.name === 'Mumbai Branch')).toBe(true);

    const salesRes = postVoucher(db, {
      id: 'v_p12_sales',
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-05-10',
      partyLedgerId: party.id,
      roundOffPaise: 40,
      entries: [
        { ledgerId: party.id, type: 'Dr', amountPaise: 118000 },
        { ledgerId: sales.id, type: 'Cr', amountPaise: 118000 }
      ],
      charges: [{ ledgerId: sales.id, amountPaise: 5000, gstRateBp: 0, taxableFlag: false }],
      billReferences: [
        { ledgerId: party.id, refType: 'NewRef', refName: 'INV-12', amountPaise: 118000, type: 'Dr', dueDate: '2024-06-10' }
      ],
      costCentres: [{ entryIndex: 1, costCentreId: cc.id, amountPaise: 118000 }]
    });
    expect(salesRes.success).toBe(true);

    // Optional voucher should NOT appear in pending bills or cost centre summary
    postVoucher(db, {
      id: 'v_p12_opt',
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2024-05-11',
      partyLedgerId: party.id,
      isOptional: true,
      entries: [
        { ledgerId: party.id, type: 'Dr', amountPaise: 50000 },
        { ledgerId: sales.id, type: 'Cr', amountPaise: 50000 }
      ],
      billReferences: [{ ledgerId: party.id, refType: 'NewRef', refName: 'OPT-1', amountPaise: 50000, type: 'Dr' }],
      costCentres: [{ entryIndex: 1, costCentreId: cc.id, amountPaise: 50000 }]
    });

    const pendingBefore = getPendingBillsForLedger(db, party.id, '2024-06-15');
    expect(pendingBefore.map((b) => b.refName)).toEqual(['INV-12']);
    expect(pendingBefore[0].pendingPaise).toBe(118000);

    // Partial receipt settles 40000 against INV-12
    const recRes = postVoucher(db, {
      id: 'v_p12_rcpt',
      voucherTypeId: 'vtype_receipt',
      voucherType: 'Receipt',
      date: '2024-05-15',
      partyLedgerId: party.id,
      entries: [
        { ledgerId: cash.id, type: 'Dr', amountPaise: 40000 },
        { ledgerId: party.id, type: 'Cr', amountPaise: 40000 }
      ],
      billReferences: [{ ledgerId: party.id, refType: 'AgstRef', refName: 'INV-12', amountPaise: 40000, type: 'Cr' }]
    });
    expect(recRes.success).toBe(true);

    const pendingAfter = getPendingBillsForLedger(db, party.id, '2024-06-15');
    expect(pendingAfter[0].pendingPaise).toBe(78000);

    // Report generators
    const outRep = getBillsOutstandingReport(db, { asOnDate: '2024-06-15' });
    expect(outRep.some((r) => r.refName === 'INV-12' && r.pendingPaise === 78000)).toBe(true);
    expect(executeReport(db, 'bills_outstanding', { toDate: '2024-06-15' }).rows.length).toBeGreaterThanOrEqual(1);

    const ccSummary = getCostCentreSummary(db);
    expect(ccSummary.find((c) => c.id === cc.id)?.total_amount_paise).toBe(118000);
    expect(executeReport(db, 'cost_centre_summary', {}).rows.length).toBe(1);

    // Loaded vouchers hydrate bill_references, charges, cost_centres
    const loadedSales = getAllVouchersQuery(db).find((v) => v.id === 'v_p12_sales');
    expect(loadedSales.bill_references.length).toBe(1);
    expect(loadedSales.charges.length).toBe(1);
    expect(loadedSales.cost_centres.length).toBe(1);
  });
});
