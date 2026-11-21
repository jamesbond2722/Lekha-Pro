/**
 * LekhaPro: GST Engine Vitest Test Suite (Phase 12)
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import {
  saveGstRate,
  getGstRateForHsn,
  saveCompanyGstRegistration,
  resolvePlaceOfSupply,
  checkEwayApplicability,
  checkEinvoiceApplicability
} from '../electron/engine/gst/gstMasters';
import {
  computeGstBreakup,
  classifySupplyType,
  recordVoucherGstLines
} from '../electron/engine/gst/voucherGstEngine';
import {
  generateGstr1Summary,
  exportGstr1Json
} from '../electron/engine/gst/gstr1Engine';
import {
  generateGstr3bSummary,
  exportGstr3bJson
} from '../electron/engine/gst/gstr3bEngine';
import {
  importGstr2bLines,
  reconcileGstr2bWithBooks
} from '../electron/engine/gst/gstr2bEngine';
import {
  generateEwayBillJson,
  generateEinvoiceJson,
  recordEinvoiceResponse
} from '../electron/engine/gst/ewayAndEinvoiceEngine';
import { runGstHealthChecks } from '../electron/engine/gst/gstHealthCheckEngine';

describe('Phase 12: GST Complete Engine', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_gst.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    // Seed voucher types, account groups & company registration
    db.prepare(`
      INSERT INTO voucher_types (id, name, category)
      VALUES 
        ('vtype_sales', 'Sales', 'Sales'),
        ('vtype_pur', 'Purchase', 'Purchase'),
        ('vtype_crn', 'Credit Note', 'Journal'),
        ('vtype_dbn', 'Debit Note', 'Journal')
    `).run();

    db.prepare("INSERT INTO account_groups (id, name, nature) VALUES ('grp_debtors', 'Sundry Debtors', 'Asset'), ('grp_creditors', 'Sundry Creditors', 'Liability')").run();

    saveCompanyGstRegistration(db, {
      gstin: '29AABCL1234F1Z5',
      legalName: 'LekhaPro Technologies Pvt Ltd',
      tradeName: 'LekhaPro',
      stateCode: '29',
      isDefault: true
    });
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) {
      try { fs.unlinkSync(dbPath); } catch {}
    }
    const bakFiles = fs.readdirSync(__dirname).filter((f) => f.startsWith('test_gst.db.bak_'));
    for (const b of bakFiles) {
      try { fs.unlinkSync(path.resolve(__dirname, b)); } catch {}
    }
  });

  it('12.1: GST masters, place of supply, and threshold applicability', () => {
    saveGstRate(db, {
      hsnOrSac: '8471',
      description: 'Computers & Peripheral Units',
      rateBp: 1800,
      effectiveFrom: '2024-04-01'
    });

    const rate = getGstRateForHsn(db, '8471', '2026-04-10');
    expect(rate).not.toBeNull();
    expect(rate?.rate_bp).toBe(1800);

    // Place of supply resolution
    const intra = resolvePlaceOfSupply('29', '29');
    expect(intra.isInterState).toBe(false);
    expect(intra.taxType).toBe('INTRA');

    const inter = resolvePlaceOfSupply('29', '27');
    expect(inter.isInterState).toBe(true);
    expect(inter.taxType).toBe('INTER');

    // Thresholds
    const ewayCheck = checkEwayApplicability(db, true, 6000000); // Rs 60k vs Rs 50k threshold
    expect(ewayCheck.applicable).toBe(true);

    const einvoiceCheck = checkEinvoiceApplicability(db, 600000000); // Rs 6 Cr vs Rs 5 Cr threshold
    expect(einvoiceCheck.applicable).toBe(true);
  });

  it('12.2: Computes GST tax breakup and classifies supply types accurately', () => {
    // 1. Intrastate 18% on Rs 1,000 (100000 paise) -> CGST 9%, SGST 9%
    const intraBreakup = computeGstBreakup(100000, 1800, false);
    expect(intraBreakup.cgstPaise).toBe(9000);
    expect(intraBreakup.sgstPaise).toBe(9000);
    expect(intraBreakup.igstPaise).toBe(0);
    expect(intraBreakup.totalInvoicePaise).toBe(118000);

    // 2. Interstate 18% on Rs 1,000 -> IGST 18%
    const interBreakup = computeGstBreakup(100000, 1800, true);
    expect(interBreakup.igstPaise).toBe(18000);
    expect(interBreakup.cgstPaise).toBe(0);

    // 3. Supply classification
    expect(classifySupplyType({ partyGstin: '27AABCL1234F1Z1', isInterState: true, invoiceValuePaise: 50000 })).toBe('B2B');
    expect(classifySupplyType({ partyGstin: null, isInterState: true, invoiceValuePaise: 30000000 })).toBe('B2CL'); // > Rs 2.5L interstate
    expect(classifySupplyType({ partyGstin: null, isInterState: false, invoiceValuePaise: 30000000 })).toBe('B2CS');
    expect(classifySupplyType({ isRcm: true, isInterState: false, invoiceValuePaise: 50000 })).toBe('RCM');
  });

  it('12.5 & 12.6: Golden dataset of 200 mixed invoices produces exact GSTR-1 and 3B totals', () => {
    // Seed 100 Outward (Sales) and 100 Inward (Purchases) = 200 total invoices
    let expectedSalesTaxable = 0;
    let expectedSalesIgst = 0;
    let expectedSalesCgst = 0;
    let expectedSalesSgst = 0;

    let expectedPurTaxable = 0;
    let expectedEligibleItc = 0;
    let expectedRcmTax = 0;

    const tx = db.transaction(() => {
      // 1. Seed 100 Sales Vouchers
      for (let i = 1; i <= 100; i++) {
        const vId = `vch_sale_${i}`;
        const isInter = i % 3 === 0;
        const isB2b = i <= 60;
        const isB2cl = !isB2b && isInter && i > 90;
        const partyGstin = isB2b ? (isInter ? '27AABCT9999F1Z1' : '29AABCT9999F1Z2') : null;
        const partyId = `party_cust_${i}`;

        db.prepare('INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code) VALUES (?, ?, ?, ?, ?)')
          .run(partyId, `Customer ${i}`, 'grp_debtors', partyGstin, isInter ? '27' : '29');

        const taxable = isB2cl ? 30000000 : (10000 + i * 1000) * 100; // paise
        const taxRate = 1800; // 18%
        const breakup = computeGstBreakup(taxable, taxRate, isInter);

        expectedSalesTaxable += taxable;
        expectedSalesIgst += breakup.igstPaise;
        expectedSalesCgst += breakup.cgstPaise;
        expectedSalesSgst += breakup.sgstPaise;

        db.prepare(`
          INSERT INTO vouchers (
            id, voucher_type_id, voucher_type, voucher_number, date,
            party_ledger_id, is_interstate, subtotal_paise, cgst_paise,
            sgst_paise, igst_paise, total_paise, is_cancelled, created_at, updated_at
          ) VALUES (?, 'vtype_sales', 'Sales', ?, '2026-04-15', ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).run(vId, `INV-${1000 + i}`, partyId, isInter ? 1 : 0, taxable, breakup.cgstPaise, breakup.sgstPaise, breakup.igstPaise, breakup.totalInvoicePaise);

        recordVoucherGstLines(db, vId, [{
          lineNo: 1,
          hsn: '8471',
          taxablePaise: taxable,
          rateBp: taxRate,
          cgstPaise: breakup.cgstPaise,
          sgstPaise: breakup.sgstPaise,
          igstPaise: breakup.igstPaise,
          itcClass: 'eligible',
          supplyType: classifySupplyType({ partyGstin, isInterState: isInter, invoiceValuePaise: breakup.totalInvoicePaise })
        }]);
      }

      // 2. Seed 100 Purchase Vouchers
      for (let j = 1; j <= 100; j++) {
        const pId = `vch_pur_${j}`;
        const isRcm = j > 90; // 10 RCM
        const isIneligible = j > 80 && j <= 90; // 10 Ineligible 17(5)
        const supplierGstin = `29SUPPL${1000 + j}F1Z1`;
        const supplierId = `suppl_${j}`;

        db.prepare('INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code) VALUES (?, ?, ?, ?, ?)')
          .run(supplierId, `Vendor ${j}`, 'grp_creditors', supplierGstin, '29');

        const taxable = 5000000; // Rs 50k (5000000 paise)
        const breakup = computeGstBreakup(taxable, 1800, false);
        expectedPurTaxable += taxable;

        if (isRcm) {
          expectedRcmTax += breakup.totalGstPaise;
        } else if (!isIneligible) {
          expectedEligibleItc += breakup.totalGstPaise;
        }

        db.prepare(`
          INSERT INTO vouchers (
            id, voucher_type_id, voucher_type, voucher_number, reference_no, date,
            party_ledger_id, is_interstate, is_rcm, subtotal_paise, cgst_paise,
            sgst_paise, igst_paise, total_paise, is_cancelled, created_at, updated_at
          ) VALUES (?, 'vtype_pur', 'Purchase', ?, ?, '2026-04-18', ?, 0, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `).run(pId, `PUR-${j}`, `BILL-${j}`, supplierId, isRcm ? 1 : 0, taxable, breakup.cgstPaise, breakup.sgstPaise, 0, breakup.totalInvoicePaise);

        recordVoucherGstLines(db, pId, [{
          lineNo: 1,
          hsn: '8471',
          taxablePaise: taxable,
          rateBp: 1800,
          cgstPaise: breakup.cgstPaise,
          sgstPaise: breakup.sgstPaise,
          igstPaise: 0,
          itcClass: isIneligible ? 'ineligible_17_5' : 'eligible',
          supplyType: isRcm ? 'RCM' : 'B2B'
        }]);
      }
    });
    tx();

    // Verify GSTR-1 Summary
    const gstr1 = generateGstr1Summary(db, { filingPeriod: '042026', fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(gstr1.b2b.length).toBe(60);
    const gstr1TotalTaxable = gstr1.hsn.data.reduce((sum, h) => sum + h.txval_paise, 0);
    expect(gstr1TotalTaxable).toBe(expectedSalesTaxable);
    expect(gstr1.hsn.data.reduce((sum, h) => sum + h.iamt_paise, 0)).toBe(expectedSalesIgst);
    expect(gstr1.hsn.data.reduce((sum, h) => sum + h.camt_paise, 0)).toBe(expectedSalesCgst);

    const json1 = exportGstr1Json(gstr1);
    expect(JSON.parse(json1).gstin).toBe('29AABCL1234F1Z5');

    // Verify GSTR-3B Summary
    const gstr3b = generateGstr3bSummary(db, { filingPeriod: '042026', fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(gstr3b.table31.outward_taxable.txval_paise).toBe(expectedSalesTaxable);
    expect(gstr3b.table31.outward_taxable.iamt_paise).toBe(expectedSalesIgst);
    expect(gstr3b.table31.outward_taxable.camt_paise).toBe(expectedSalesCgst);
    expect(gstr3b.table31.inward_rcm.txval_paise).toBe(5000000 * 10);

    // Verify Table 4 ITC All Other: 80 invoices * 900000 paise (CGST 450000 + SGST 450000)
    expect(gstr3b.table4.itc_available_all_other.camt_paise).toBe(450000 * 80);
    // Verify Table 4 Ineligible 17(5): 10 invoices * 450000 paise
    expect(gstr3b.table4.ineligible_17_5.camt_paise).toBe(450000 * 10);

    const json3b = exportGstr3bJson(gstr3b);
    expect(JSON.parse(json3b).ret_period).toBe('042026');
  });

  it('12.7: GSTR-2B import and reconciliation identifies matched, mismatch, and ITC at risk', () => {
    db.prepare("INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code) VALUES ('suppl_1', 'Vendor 1', 'grp_creditors', '29SUPPL1001F1Z1', '29'), ('suppl_2', 'Vendor 2', 'grp_creditors', '29SUPPL1002F1Z1', '29')").run();
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, reference_no, date, party_ledger_id, is_interstate, total_paise)
      VALUES 
        ('v_pur_2b_1', 'vtype_pur', 'Purchase', 'PUR-1', 'BILL-1', '2026-04-18', 'suppl_1', 0, 5900000),
        ('v_pur_2b_2', 'vtype_pur', 'Purchase', 'PUR-2', 'BILL-2', '2026-04-18', 'suppl_2', 0, 5000000),
        ('v_pur_2b_3', 'vtype_pur', 'Purchase', 'PUR-3', 'BILL-UNREPORTED', '2026-04-18', 'suppl_1', 0, 1180000)
    `).run();
    recordVoucherGstLines(db, 'v_pur_2b_1', [{ lineNo: 1, hsn: '8471', taxablePaise: 5000000, rateBp: 1800, cgstPaise: 450000, sgstPaise: 450000 }]);
    recordVoucherGstLines(db, 'v_pur_2b_2', [{ lineNo: 1, hsn: '8471', taxablePaise: 4000000, rateBp: 1800, cgstPaise: 360000, sgstPaise: 360000 }]);
    recordVoucherGstLines(db, 'v_pur_2b_3', [{ lineNo: 1, hsn: '8471', taxablePaise: 1000000, rateBp: 1800, cgstPaise: 90000, sgstPaise: 90000 }]);

    const lines2b = [
      { gstin: '29SUPPL1001F1Z1', invoiceNo: 'BILL-1', invoiceDate: '2026-04-18', invoiceValuePaise: 5900000, taxableValuePaise: 5000000, cgstPaise: 450000, sgstPaise: 450000 },
      { gstin: '29SUPPL1002F1Z1', invoiceNo: 'BILL-2', invoiceDate: '2026-04-18', invoiceValuePaise: 7000000, taxableValuePaise: 6000000, cgstPaise: 540000, sgstPaise: 540000 },
      { gstin: '29SUPPL9999F1Z1', invoiceNo: 'BILL-GHOST', invoiceDate: '2026-04-18', invoiceValuePaise: 1180000, taxableValuePaise: 1000000, cgstPaise: 90000, sgstPaise: 90000 }
    ];

    const imp = importGstr2bLines(db, '042026', lines2b);
    expect(imp.importedCount).toBe(3);

    const recon = reconcileGstr2bWithBooks(db, '042026', 100);
    expect(recon.matchedCount).toBe(1);
    expect(recon.mismatchCount).toBe(1);
    expect(recon.in2bOnlyCount).toBe(1);
    expect(recon.itcAtRiskPaise).toBeGreaterThan(0);
  });

  it('12.8, 12.9 & 12.11: E-Way Bill, E-Invoice JSON and GST health check diagnostics', () => {
    db.prepare("INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code) VALUES ('cust_eway', 'Buyer Co', 'grp_debtors', '29XYZAB1234C1Z1', '29')").run();
    db.prepare(`
      INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, is_interstate, subtotal_paise, cgst_paise, sgst_paise, total_paise)
      VALUES ('v_sal_eway', 'vtype_sales', 'Sales', 'INV-EWAY-1', '2026-04-20', 'cust_eway', 0, 10000000, 900000, 900000, 11800000)
    `).run();
    recordVoucherGstLines(db, 'v_sal_eway', [{ lineNo: 1, hsn: '8471', taxablePaise: 10000000, rateBp: 1800, cgstPaise: 900000, sgstPaise: 900000 }]);

    const ewayJson = generateEwayBillJson(db, 'v_sal_eway');
    expect(ewayJson.billLists[0].docType).toBe('INV');
    expect(ewayJson.billLists[0].itemList.length).toBeGreaterThan(0);

    const einvJson = generateEinvoiceJson(db, 'v_sal_eway');
    expect(einvJson.Version).toBe('1.1');
    expect(einvJson.TranDtls.TaxSch).toBe('GST');

    recordEinvoiceResponse(db, {
      voucherId: 'v_sal_eway',
      irn: 'abc1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      ackNo: '11223344',
      ackDate: '2026-04-15 10:00:00'
    });

    const updatedV = db.prepare('SELECT irn, irn_ack_no FROM vouchers WHERE id = ?').get('v_sal_eway') as any;
    expect(updatedV.irn).toContain('abc1234567890');

    // Run GST health check diagnostics
    const healthIssues = runGstHealthChecks(db, { fromDate: '2026-04-01', toDate: '2026-04-30' });
    expect(Array.isArray(healthIssues)).toBe(true);
  });
});
