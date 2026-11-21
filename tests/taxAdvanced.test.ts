/**
 * LekhaPro: Tax Engine Advanced & Cumulative Tests
 * Phase 13: Cumulative annual threshold, Section Map (1961 vs 2025), Presumptive & Router
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import * as path from 'path';
import { getSectionMappings } from '../electron/engine/tax/tdsMasters';
import { calculateTds, recordTdsDeduction } from '../electron/engine/tax/tdsCalculationEngine';
import { computeIncomeTax, computePresumptiveTax } from '../electron/engine/tax/incomeTaxComputationEngine';
import { executeDomainQuery } from '../electron/db/queries/domainQueryRouter';

describe('Phase 13: Advanced Tax & Presumptive Tests', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_creditors', 'Sundry Creditors', 'Liability');
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method) VALUES
        ('vch_type_pur', 'Purchase', 'Purchase', 'Auto');
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, pan, pan_status, deductee_type)
      VALUES
        ('led_vendor_ann', 'Annual Contractor Ind', 'grp_creditors', 'AAAPA1111A', 'valid', 'individual');
    `).run();
  });

  it('13.1: Section mapping between 1961 Act and 2025 Act', () => {
    const mappings = getSectionMappings(db);
    expect(mappings.length).toBeGreaterThanOrEqual(6);
    const sec194C = mappings.find((m) => m.old_ref === '194C');
    expect(sec194C).toBeDefined();
    expect(sec194C?.topic).toContain('Contractor');

    const sec206c = mappings.find((m) => m.old_ref === '206C(1H)');
    expect(sec206c).toBeDefined();
  });

  it('13.2: Cumulative annual threshold crossing across multiple bills', () => {
    // Insert vouchers for foreign key constraints
    const insertVch = db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise)
      VALUES (?, 'vch_type_pur', 'purchase', ?, ?, 'led_vendor_ann', 2500000)
    `);
    insertVch.run('vch_01', 'PUR-01', '2026-05-01');
    insertVch.run('vch_02', 'PUR-02', '2026-06-01');
    insertVch.run('vch_03', 'PUR-03', '2026-07-01');

    // 194C: single threshold Rs 30,000, annual threshold Rs 1,00,000 (10000000 paise)
    // Bill 1: Rs 25,000 (< 30k single, cumulative 25k < 100k) -> No TDS
    const bill1 = calculateTds(db, {
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000,
      date: '2026-05-01'
    });
    expect(bill1.applicable).toBe(false);

    // Record deduction (base recorded for cumulative tracking)
    recordTdsDeduction(db, {
      voucherId: 'vch_01',
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      basePaise: 2500000,
      rateBp: 0,
      tdsPaise: 0,
      deductedOn: '2026-05-01'
    });

    // Bill 2: Rs 25,000 (cumulative 50k < 100k) -> No TDS
    const bill2 = calculateTds(db, {
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000,
      date: '2026-06-01'
    });
    expect(bill2.applicable).toBe(false);

    recordTdsDeduction(db, {
      voucherId: 'vch_02',
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      basePaise: 2500000,
      rateBp: 0,
      tdsPaise: 0,
      deductedOn: '2026-06-01'
    });

    // Bill 3: Rs 25,000 (cumulative 75k < 100k) -> No TDS
    const bill3 = calculateTds(db, {
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000,
      date: '2026-07-01'
    });
    expect(bill3.applicable).toBe(false);

    recordTdsDeduction(db, {
      voucherId: 'vch_03',
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      basePaise: 2500000,
      rateBp: 0,
      tdsPaise: 0,
      deductedOn: '2026-07-01'
    });

    // Bill 4: Rs 25,000 (cumulative reaches 100k >= 100k annual threshold) -> TDS APPLIES!
    const bill4 = calculateTds(db, {
      partyId: 'led_vendor_ann',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000,
      date: '2026-08-01'
    });
    expect(bill4.applicable).toBe(true);
    expect(bill4.rateBp).toBe(100); // 1% for individual
    expect(bill4.tdsPaise).toBe(25000); // Rs 250 = 25000 paise
    expect(bill4.reason).toContain('Cumulative annual threshold');
  });

  it('13.6: Proprietorship progressive tax calculation and Section 87A rebate', () => {
    // Case 1: Taxable income Rs 6,50,000 (<= 7L) -> Full rebate under Sec 87A (Tax = 0)
    const taxRebate = computeIncomeTax(db, {
      entityType: 'proprietorship',
      financialYear: '2026-27',
      fyId: 'fy_2026_27',
      netProfitAsPerBooksPaise: 65000000
    });
    expect(taxRebate.grossTaxPaise).toBe(0);
    expect(taxRebate.totalTaxLiabilityPaise).toBe(0);

    // Case 2: Taxable income Rs 10,00,000 (> 7L)
    // Slabs: 0-3L @0 = 0
    // 3L-7L (4L) @5% = 20,000
    // 7L-10L (3L) @10% = 30,000
    // Total gross = 50,000 (5000000 paise)
    // Cess @4% = 2,000 (200000 paise)
    // Total = 52,000 (5200000 paise)
    const taxAbove = computeIncomeTax(db, {
      entityType: 'proprietorship',
      financialYear: '2026-27',
      fyId: 'fy_2026_27',
      netProfitAsPerBooksPaise: 100000000
    });
    expect(taxAbove.grossTaxPaise).toBe(5000000);
    expect(taxAbove.cessPaise).toBe(200000);
    expect(taxAbove.totalTaxLiabilityPaise).toBe(5200000);
  });

  it('13.8: Presumptive taxation scheme 44AD and 44ADA', () => {
    // 44AD: Cash turnover Rs 50L (8%) + Digital turnover Rs 50L (6%)
    // Deemed profit = (50L * 8%) + (50L * 6%) = 4L + 3L = 7L (70000000 paise)
    const p44ad = computePresumptiveTax(500000000, 500000000, '44AD');
    expect(p44ad.deemedProfitPaise).toBe(70000000);

    // 44ADA: Professional gross receipts Rs 30L @ 50% = Rs 15L (150000000 paise)
    const p44ada = computePresumptiveTax(100000000, 200000000, '44ADA');
    expect(p44ada.deemedProfitPaise).toBe(150000000);
    expect(p44ada.minimumRateBp).toBe(5000);
  });

  it('Router: executeDomainQuery handles tax queries seamlessly', () => {
    const sec = executeDomainQuery(db, 'tax:getSection', { sectionCode: '194C' });
    expect(sec).toBeDefined();
    expect(sec.section_code).toBe('194C');

    const adv = executeDomainQuery(db, 'tax:estimateAdvanceTax', { totalEstimatedTaxPaise: 10000000, paidTillDatePaise: 0 });
    expect(adv.instalments.length).toBe(4);
    expect(adv.instalments[0].cumulativeDuePaise).toBe(1500000);

    const pres = executeDomainQuery(db, 'tax:computePresumptive', { turnoverCashPaise: 1000000, turnoverDigitalPaise: 0, scheme: '44AD' });
    expect(pres.deemedProfitPaise).toBe(80000);
  });
});
