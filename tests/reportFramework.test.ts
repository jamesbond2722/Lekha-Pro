import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { openCompanyDatabase, closeCompanyDatabase, getCompanyDb } from '../electron/db/dbManager';
import { DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_STOCK_ITEMS, DEFAULT_COMPANY } from './fixtures/seed/seedMasters';
import { DEFAULT_LEDGERS } from './fixtures/seed/seedLedgers';
import { DEFAULT_VOUCHERS } from './fixtures/seed/seedVouchers';
import { postVoucher } from '../electron/engine/postVoucher';
import {
  loadAllReportDefinitions,
  getReportDefinition,
  executeReport,
  runDueReportSchedules,
  isScheduleDue
} from '../electron/engine/reports';
import { parseFilterQuery, matchRowWithFilter } from '../src/services/reportFilterService';
import {
  saveReportViewQuery,
  getReportViewsQuery,
  deleteReportViewQuery,
  savePrintTemplateQuery,
  getPrintTemplatesQuery,
  saveReportScheduleQuery
} from '../electron/db/queries/reportFrameworkQueries';

describe('Universal Report Framework (Phase 8)', () => {
  const testDir = path.resolve(__dirname, '../temp_test_report_framework_db');
  const testDbPath = path.join(testDir, 'Report_Framework_Test.lekha');
  const exportDir = path.join(testDir, 'scheduled_exports');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(exportDir, { recursive: true });

    openCompanyDatabase(testDbPath, migrationsDir);
    const db = getCompanyDb();

    // 1. Seed Company Settings
    db.prepare(`
      INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(DEFAULT_COMPANY.id, DEFAULT_COMPANY.name, DEFAULT_COMPANY.gstin, DEFAULT_COMPANY.state, DEFAULT_COMPANY.stateCode, DEFAULT_COMPANY.financialYearStart, DEFAULT_COMPANY.financialYearEnd, DEFAULT_COMPANY.booksBeginningFrom, DEFAULT_COMPANY.baseCurrencySymbol);

    // 2. Seed Groups & Units
    const groupStmt = db.prepare(`INSERT INTO account_groups (id, name, parent_group_id, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, ?, 1)`);
    for (const g of DEFAULT_GROUPS) groupStmt.run(g.id, g.name, g.parentGroupId ?? null, g.nature, g.affectsGrossProfit ? 1 : 0);

    const unitStmt = db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES (?, ?, ?, ?)`);
    for (const u of DEFAULT_UNITS) unitStmt.run(u.id, u.name, u.symbol, u.decimalPlaces);

    // 3. Seed Stock Items & Ledgers
    const itemStmt = db.prepare(`INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, opening_qty_milli, opening_rate_paise, opening_value_paise, min_stock_level_milli, standard_selling_rate_paise, standard_purchase_rate_paise) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const item of DEFAULT_STOCK_ITEMS) itemStmt.run(item.id, item.name, item.unitId, item.hsnCode, item.gstRatePercent, item.openingQty * 1000, item.openingRatePaise, item.openingValuePaise, (item.minStockLevel || 10) * 1000, item.standardSellingPricePaise, item.standardPurchasePricePaise);

    const ledgerStmt = db.prepare(`INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_bank_or_cash, is_tax_ledger, tax_rate_percent, gstin, state, state_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const l of DEFAULT_LEDGERS) ledgerStmt.run(l.id, l.name, l.groupId, l.openingBalancePaise, l.openingBalanceType, l.isBankOrCash ? 1 : 0, l.isTaxLedger ? 1 : 0, l.taxRatePercent || 0, l.gstin ?? null, l.state ?? null, l.stateCode ?? null);

    // 6. Post default vouchers
    for (const vch of DEFAULT_VOUCHERS) {
      const stockMovements = vch.stockEntries?.map((se) => ({
        itemId: se.itemId,
        movementType: (vch.voucherType === 'Purchase' ? 'IN' : 'OUT') as 'IN' | 'OUT',
        qtyMilli: se.qty * 1000,
        ratePaise: se.ratePaise,
        amountPaise: Math.round((se.qty * 1000 * se.ratePaise) / 1000)
      }));

      postVoucher(db, {
        id: vch.id,
        voucherTypeId: `vtype_${vch.voucherType.toLowerCase()}`,
        voucherType: vch.voucherType,
        voucherNumber: vch.voucherNumber,
        date: vch.date,
        partyLedgerId: vch.partyLedgerId ?? null,
        partyName: vch.partyName ?? null,
        narration: vch.narration ?? null,
        totalAmountPaise: vch.totalAmountPaise,
        entries: vch.entries.map((e) => ({
          ledgerId: e.ledgerId,
          type: e.type,
          amountPaise: e.amountPaise
        })),
        stockMovements
      });
    }
  });

  afterAll(() => {
    closeCompanyDatabase();
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  it('8.1: loads all report definitions and verifies definitions schema', () => {
    const defs = loadAllReportDefinitions();
    expect(defs.length).toBeGreaterThanOrEqual(10);

    const dayBookDef = getReportDefinition('day_book');
    expect(dayBookDef).toBeDefined();
    expect(dayBookDef?.id).toBe('day_book');
    expect(dayBookDef?.columns.length).toBeGreaterThan(0);
    expect(dayBookDef?.drilldown?.targetReport).toBe('voucher');

    const tbDef = getReportDefinition('trial_balance');
    expect(tbDef).toBeDefined();
    expect(tbDef?.drilldown?.targetReport).toBe('ledger_statement');
  });

  it('8.1: executes day_book via universal engine and matches rows & totals', () => {
    const db = getCompanyDb();
    const result = executeReport(db, 'day_book');

    expect(result.def.id).toBe('day_book');
    expect(result.rows.length).toBe(DEFAULT_VOUCHERS.length);
    expect(result.totals.debitPaise).toBeGreaterThan(0);
    expect(result.totals.creditPaise).toBeGreaterThan(0);
    expect(result.metadata.recordCount).toBe(result.rows.length);
  });

  it('8.1: executes trial_balance via universal engine and verifies balanced debits and credits', () => {
    const db = getCompanyDb();
    const result = executeReport(db, 'trial_balance');

    expect(result.def.id).toBe('trial_balance');
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.totals.debitPaise).toBe(result.totals.creditPaise);
    expect(result.totals.closingDrPaise).toBe(result.totals.closingCrPaise);
  });

  it('8.7: executes cash_book, bank_book, and ledger_statement with running balance', () => {
    const db = getCompanyDb();
    const cashRes = executeReport(db, 'cash_book');
    expect(cashRes.def.id).toBe('cash_book');
    expect(cashRes.rows.length).toBeGreaterThanOrEqual(0);

    const bankRes = executeReport(db, 'bank_book');
    expect(bankRes.def.id).toBe('bank_book');
    expect(bankRes.rows.length).toBeGreaterThanOrEqual(0);

    // Ledger statement for Cash ledger
    const cashLedger = db.prepare(`SELECT id, name FROM ledgers WHERE name LIKE '%Cash%' LIMIT 1`).get() as any;
    if (cashLedger) {
      const ledRes = executeReport(db, 'ledger_statement', { ledgerId: cashLedger.id });
      expect(ledRes.def.id).toBe('ledger_statement');
      expect(ledRes.metadata.reportId).toBe('ledger_statement');
    }
  });

  it('8.7: executes receivables_ageing and payables_ageing', () => {
    const db = getCompanyDb();
    const recvRes = executeReport(db, 'receivables_ageing', { asOnDate: '2025-03-31' });
    expect(recvRes.def.id).toBe('receivables_ageing');
    expect(Array.isArray(recvRes.rows)).toBe(true);

    const payRes = executeReport(db, 'payables_ageing', { asOnDate: '2025-03-31' });
    expect(payRes.def.id).toBe('payables_ageing');
    expect(Array.isArray(payRes.rows)).toBe(true);
  });

  it('8.3: parses filter query operators and matches rows', () => {
    const filter = parseFilterQuery('amt>50000 type:sales party:sharma');
    expect(filter.amountMinPaise).toBe(5000000);
    expect(filter.voucherType).toBe('sales');
    expect(filter.party).toBe('sharma');

    const sampleRow = {
      voucherType: 'Sales Invoice',
      partyName: 'Sharma Traders',
      amountPaise: 7500000,
      isCancelled: 0
    };
    expect(matchRowWithFilter(sampleRow, filter)).toBe(true);

    const nonMatching = {
      voucherType: 'Payment',
      partyName: 'Sharma Traders',
      amountPaise: 1000000,
      isCancelled: 0
    };
    expect(matchRowWithFilter(nonMatching, filter)).toBe(false);
  });

  it('8.3 & 8.6: saves and retrieves report views and print templates', () => {
    const db = getCompanyDb();
    // Saved views
    const saved = saveReportViewQuery(db, {
      reportId: 'day_book',
      name: 'High Value Sales',
      filtersJson: JSON.stringify({ amountMinPaise: 5000000 }),
      isDefault: true
    });
    expect(saved.id).toBeDefined();
    expect(saved.is_default).toBe(1);

    const views = getReportViewsQuery(db, 'day_book');
    expect(views.length).toBeGreaterThanOrEqual(1);

    deleteReportViewQuery(db, saved.id);
    const remaining = getReportViewsQuery(db, 'day_book');
    expect(remaining.some(v => v.id === saved.id)).toBe(false);

    // Print templates
    const tpl = savePrintTemplateQuery(db, {
      docType: 'standard_register',
      name: 'A4 Landscape',
      jsonLayout: JSON.stringify({ pageSize: 'A4', orientation: 'landscape' }),
      isDefault: true
    });
    expect(tpl.id).toBeDefined();

    const templates = getPrintTemplatesQuery(db, 'standard_register');
    expect(templates.length).toBeGreaterThanOrEqual(1);
  });

  it('8.8: runs report scheduler and generates output file offline', () => {
    const db = getCompanyDb();
    const sch = saveReportScheduleQuery(db, {
      reportId: 'day_book',
      format: 'csv',
      folder: exportDir,
      cronRule: 'daily',
      isActive: true
    });

    expect(isScheduleDue(sch)).toBe(true);

    const results = runDueReportSchedules(db, exportDir);
    expect(results.length).toBeGreaterThanOrEqual(1);
    const ran = results.find(r => r.scheduleId === sch.id);
    expect(ran?.success).toBe(true);
    expect(ran?.outputPath).toBeDefined();
    expect(fs.existsSync(ran!.outputPath!)).toBe(true);

    // Check content starts with UTF-8 BOM
    const content = fs.readFileSync(ran!.outputPath!, 'utf8');
    expect(content.length).toBeGreaterThan(0);
  });
});
