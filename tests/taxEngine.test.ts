/**
 * LekhaPro: Tax Engine Golden Test Suite
 * Phase 13: TDS, TCS, Income Tax Computation, Block Depreciation & Advance Tax
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in basis points.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import * as path from 'path';
import { saveTdsSection, getTdsSection, saveTdsCertificate } from '../electron/engine/tax/tdsMasters';
import { calculateTds, recordTdsDeduction, cancelTdsDeduction } from '../electron/engine/tax/tdsCalculationEngine';
import { recordTdsChallan, generateForm26QData, exportForm26QJson, generateForm16AData } from '../electron/engine/tax/tdsChallanAndReturnsEngine';
import { calculateTcs } from '../electron/engine/tax/tcsEngine';
import { saveTaxAssetBlock, computeIncomeTaxDepreciation, computeIncomeTax, estimateAdvanceTaxSchedule } from '../electron/engine/tax/incomeTaxComputationEngine';

describe('Phase 13: TDS, TCS & Income Tax Engine', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    const migrationsDir = path.resolve(__dirname, '../electron/migrations');
    runMigrations(db, ':memory:', migrationsDir);

    // Seed test account groups & voucher types
    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_creditors', 'Sundry Creditors', 'Liability'),
        ('grp_debtors', 'Sundry Debtors', 'Asset');
    `).run();

    db.prepare(`
      INSERT INTO voucher_types (id, name, category, numbering_method) VALUES
        ('vch_type_pur', 'Purchase', 'Purchase', 'Auto'),
        ('vch_type_sales', 'Sales', 'Sales', 'Auto');
    `).run();

    // Seed test ledgers
    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, pan, pan_status, deductee_type)
      VALUES
        ('led_vendor_ind', 'Sharma Enterprises (Ind)', 'grp_creditors', 'ABCPS1234F', 'valid', 'individual'),
        ('led_vendor_corp', 'Apex Logistics Pvt Ltd', 'grp_creditors', 'AAACA1234B', 'valid', 'company'),
        ('led_vendor_nopan', 'No Pan Contractor', 'grp_creditors', NULL, 'not_available', 'individual'),
        ('led_cust_big', 'Mega Corp Buyer', 'grp_debtors', 'AABCM9999C', 'valid', 'company');
    `).run();
  });

  it('13.1 & 13.2: TDS calculations: threshold crossing, 20% no-PAN rate, lower deduction, cancellation', () => {
    const sec194C = getTdsSection(db, '194C');
    expect(sec194C).toBeDefined();
    expect(sec194C?.threshold_single_paise).toBe(3000000); // Rs 30,000

    // 1. Single bill below Rs 30,000 -> No TDS
    const resSmall = calculateTds(db, {
      partyId: 'led_vendor_ind',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000, // Rs 25,000
      date: '2026-05-10'
    });
    expect(resSmall.applicable).toBe(false);
    expect(resSmall.tdsPaise).toBe(0);

    // 2. Single bill above Rs 30,000 -> 1% TDS for individual (100 bp)
    const resSingleCross = calculateTds(db, {
      partyId: 'led_vendor_ind',
      sectionCode: '194C',
      invoiceAmountPaise: 5000000, // Rs 50,000
      date: '2026-05-15'
    });
    expect(resSingleCross.applicable).toBe(true);
    expect(resSingleCross.rateBp).toBe(100);
    expect(resSingleCross.tdsPaise).toBe(50000); // 1% of 50,000 = Rs 500 = 50000 paise

    // 3. Company vendor -> 2% TDS (200 bp)
    const resCorp = calculateTds(db, {
      partyId: 'led_vendor_corp',
      sectionCode: '194C',
      invoiceAmountPaise: 5000000,
      date: '2026-05-15'
    });
    expect(resCorp.applicable).toBe(true);
    expect(resCorp.rateBp).toBe(200);
    expect(resCorp.tdsPaise).toBe(100000); // 2% of 50,000 = Rs 1,000 = 100000 paise

    // 4. Section 206AA: No PAN vendor -> 20% TDS (2000 bp)
    const resNoPan = calculateTds(db, {
      partyId: 'led_vendor_nopan',
      sectionCode: '194C',
      invoiceAmountPaise: 5000000,
      date: '2026-05-15'
    });
    expect(resNoPan.applicable).toBe(true);
    expect(resNoPan.rateBp).toBe(2000);
    expect(resNoPan.tdsPaise).toBe(1000000); // 20% of 50,000 = Rs 10,000 = 1000000 paise

    // 5. Lower deduction certificate under Sec 197 (0.5% = 50 bp)
    saveTdsCertificate(db, {
      partyId: 'led_vendor_ind',
      certNo: 'LDC-197-2026',
      sectionCode: '194C',
      rateBp: 50,
      validFrom: '2026-04-01',
      validTo: '2027-03-31',
      limitPaise: 100000000 // Rs 10 Lakhs
    });

    const resLdc = calculateTds(db, {
      partyId: 'led_vendor_ind',
      sectionCode: '194C',
      invoiceAmountPaise: 10000000, // Rs 1 Lakh
      date: '2026-06-01'
    });
    expect(resLdc.applicable).toBe(true);
    expect(resLdc.rateBp).toBe(50);
    expect(resLdc.tdsPaise).toBe(50000); // 0.5% of 1,00,000 = Rs 500 = 50000 paise

    // 6. Record and cancel TDS deduction
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise)
      VALUES ('vch_tds_01', 'vch_type_pur', 'purchase', 'PUR-01', '2026-06-01', 'led_vendor_ind', 10000000)
    `).run();

    const ded = recordTdsDeduction(db, {
      voucherId: 'vch_tds_01',
      partyId: 'led_vendor_ind',
      sectionCode: '194C',
      basePaise: 10000000,
      rateBp: 50,
      tdsPaise: 50000,
      deductedOn: '2026-06-01',
      certNo: 'LDC-197-2026'
    });
    expect(ded.total_tds_paise).toBe(50000);
    expect(ded.is_cancelled).toBe(0);

    cancelTdsDeduction(db, 'vch_tds_01');
    const dedAfter = db.prepare('SELECT is_cancelled FROM tds_deductions WHERE id = ?').get(ded.id) as any;
    expect(dedAfter.is_cancelled).toBe(1);
  });

  it('13.3: TDS Challans, Form 26Q Export & Form 16A Data', () => {
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise)
      VALUES ('vch_tds_02', 'vch_type_pur', 'purchase', 'PUR-02', '2026-05-20', 'led_vendor_corp', 20000000)
    `).run();

    const ded = recordTdsDeduction(db, {
      voucherId: 'vch_tds_02',
      partyId: 'led_vendor_corp',
      sectionCode: '194C',
      basePaise: 20000000, // Rs 2 Lakhs
      rateBp: 200,
      tdsPaise: 400000, // Rs 4,000 = 400000 paise
      deductedOn: '2026-05-20'
    });

    const challan = recordTdsChallan(db, {
      challanNo: 'CH-98765',
      bsrCode: '0210045',
      date: '2026-06-07',
      sectionCode: '194C',
      amountPaise: 400000,
      filingQuarter: 'Q1',
      deductionIds: [ded.id]
    });
    expect(challan.total_paid_paise).toBe(400000);

    // Form 26Q data
    const f26q = generateForm26QData(db, { quarter: 'Q1' });
    expect(f26q.rows.length).toBe(1);
    expect(f26q.totalTdsPaise).toBe(400000);
    expect(f26q.rows[0].challanBsrCode).toBe('0210045');

    const f26qJson = exportForm26QJson(db, { quarter: 'Q1', tan: 'BLRP12345E', deductorName: 'Test Deductor', fy: '2026-27' });
    expect(f26qJson).toContain('BLRP12345E');
    expect(f26qJson).toContain('0210045');

    // Form 16A data
    const f16a = generateForm16AData(db, 'led_vendor_corp', 'Q1');
    expect(f16a.totalGrossPaidPaise).toBe(20000000);
    expect(f16a.totalTdsDeductedPaise).toBe(400000);
    expect(f16a.items.length).toBe(1);
  });

  it('13.5: TCS calculation on sales exceeding Rs 50 Lakhs (Section 206C(1H))', () => {
    // 1. Initial sale of Rs 40 Lakhs (< Rs 50L threshold) -> No TCS
    const res1 = calculateTcs(db, {
      partyId: 'led_cust_big',
      sectionCode: '206C_1H',
      saleAmountPaise: 400000000, // Rs 40 Lakhs
      date: '2026-06-10'
    });
    expect(res1.applicable).toBe(false);
    expect(res1.tcsPaise).toBe(0);

    // Record posted sales vouchers to simulate YTD sales of Rs 40 Lakhs
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, total_paise)
      VALUES ('vch_sale_01', 'vch_type_sales', 'sales', 'INV-01', '2026-06-10', 'led_cust_big', 400000000)
    `).run();

    // 2. Subsequent sale of Rs 20 Lakhs -> Cumulative = Rs 60 Lakhs, excess = Rs 10 Lakhs.
    // Rate with PAN is 0.1% (10 bp). TCS on Rs 10 Lakhs = Rs 1,000 = 100000 paise.
    const res2 = calculateTcs(db, {
      partyId: 'led_cust_big',
      sectionCode: '206C_1H',
      saleAmountPaise: 200000000, // Rs 20 Lakhs
      date: '2026-07-15'
    });
    expect(res2.applicable).toBe(true);
    expect(res2.taxableBasePaise).toBe(100000000); // Rs 10 Lakhs excess
    expect(res2.rateBp).toBe(10);
    expect(res2.tcsPaise).toBe(100000); // 100000 paise = Rs 1,000
  });

  it('13.6: Income-tax depreciation schedule with >180 days (full) and <180 days (half) rates', () => {
    saveTaxAssetBlock(db, {
      blockName: 'Plant & Machinery (15%)',
      depreciationRateBp: 1500,
      openingWdvPaise: 100000000,
      additionsMoreThan180DaysPaise: 20000000,
      additionsLessThan180DaysPaise: 10000000,
      deletionsPaise: 10000000,
      fyId: 'fy_2026_27'
    });

    const depResult = computeIncomeTaxDepreciation(db, 'fy_2026_27');
    expect(depResult.blocks.length).toBe(1);
    const blk = depResult.blocks[0];

    // Full rate base: 10,00,000 + 2,00,000 - 1,00,000 = Rs 11,00,000 @ 15% = Rs 1,65,000 (16500000 paise)
    // Half rate base: 1,00,000 @ 7.5% = Rs 7,500 (750000 paise)
    // Total allowable: 1,65,000 + 7,500 = Rs 1,72,500 (17250000 paise)
    expect(blk.allowableDepreciationPaise).toBe(17250000);

    // Closing WDV: Total pool (10L + 2L + 1L) - 1L deletions - 1.725L dep = 12L - 1.725L = Rs 10,27,500 (102750000 paise)
    expect(blk.closingWdvPaise).toBe(102750000);
  });

  it('13.6 & 13.7: Income tax computation & Advance Tax Estimator ties with CA sample', () => {
    saveTaxAssetBlock(db, {
      blockName: 'Plant & Machinery (15%)',
      depreciationRateBp: 1500,
      openingWdvPaise: 100000000,
      additionsMoreThan180DaysPaise: 20000000,
      additionsLessThan180DaysPaise: 10000000,
      deletionsPaise: 10000000,
      fyId: 'fy_2026_27'
    });

    // Partnership firm with Net Book Profit: Rs 10,00,000 (100000000 paise)
    // Add back Book Depreciation: Rs 1,50,000 (15000000 paise)
    // Deduct Income Tax Depreciation: Rs 1,72,500 (computed from asset block above)
    // Taxable Income: 10,00,000 + 1,50,000 - 1,72,500 = Rs 9,77,500 (97750000 paise)
    // Partnership tax @ 30%: Rs 2,93,250 (29325000 paise)
    // Health & Education Cess @ 4%: 2,93,250 * 0.04 = Rs 11,730 (1173000 paise)
    // Total Liability: 2,93,250 + 11,730 = Rs 3,04,980 (30498000 paise)
    const taxCalc = computeIncomeTax(db, {
      entityType: 'partnership',
      financialYear: '2026-27',
      fyId: 'fy_2026_27',
      netProfitAsPerBooksPaise: 100000000,
      addBackDepreciationBooksPaise: 15000000,
      tdsCreditsPaise: 2498000 // Rs 24,980 TDS credit
    });

    expect(taxCalc.taxableIncomePaise).toBe(97750000);
    expect(taxCalc.grossTaxPaise).toBe(29325000);
    expect(taxCalc.cessPaise).toBe(1173000);
    expect(taxCalc.totalTaxLiabilityPaise).toBe(30498000);
    expect(taxCalc.netTaxPayableOrRefundPaise).toBe(28000000); // 3,04,980 - 24,980 = Rs 2,80,000

    // Advance Tax Estimator for Rs 2,80,000 net payable:
    // Q1 (Jun 15): 15% = Rs 42,000 (4200000 paise)
    // Q2 (Sep 15): 45% = Rs 1,26,000 (12600000 paise)
    // Q3 (Dec 15): 75% = Rs 2,10,000 (21000000 paise)
    // Q4 (Mar 15): 100% = Rs 2,80,000 (28000000 paise)
    const adv = estimateAdvanceTaxSchedule(28000000, 0);
    expect(adv.instalments.length).toBe(4);
    expect(adv.instalments[0].cumulativeDuePaise).toBe(4200000);
    expect(adv.instalments[1].cumulativeDuePaise).toBe(12600000);
    expect(adv.instalments[2].cumulativeDuePaise).toBe(21000000);
    expect(adv.instalments[3].cumulativeDuePaise).toBe(28000000);
  });
});
