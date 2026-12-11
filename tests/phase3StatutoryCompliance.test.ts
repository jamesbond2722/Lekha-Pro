import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as path from 'path';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { calculateTds, recordTdsDeduction } from '../electron/engine/tax/tdsCalculationEngine';
import { computeIncomeTax } from '../electron/engine/tax/incomeTaxComputationEngine';
import { generateGstr1Summary, exportGstr1Json } from '../electron/engine/gst/gstr1Engine';
import { generateGstr3bSummary, exportGstr3bJson } from '../electron/engine/gst/gstr3bEngine';
import { generateEwayBillJson, generateEinvoiceJson } from '../electron/engine/gst/ewayAndEinvoiceEngine';
import { importGstr2bLines, reconcileGstr2bWithBooks } from '../electron/engine/gst/gstr2bEngine';
import { saveTrustFund, recordDonationReceipt, recordFundMovement } from '../electron/engine/institution/trustFundsAndDonationsEngine';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'electron/migrations');

function seedPhase3Company(db: Database.Database) {
  db.prepare(`
    INSERT OR IGNORE INTO settings (id, company_name, state, state_code, gstin, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
    VALUES ('current', 'Compliance Co', 'Karnataka', '29', '29AABCC1234F1Z5', '2026-04-01', '2027-03-31', '2026-04-01', '₹')
  `).run();
  db.prepare(`INSERT OR IGNORE INTO units (id, name, symbol, formal_name, decimal_places) VALUES ('unit_kgs', 'Kilograms', 'KGS', 'KILOGRAMS', 3)`).run();
  db.prepare(`INSERT OR IGNORE INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent, is_active) VALUES ('item_chem', 'Chemical Grade A', 'unit_kgs', '2801', 18, 1)`).run();

  const groups = [
    ['grp_debt', 'Sundry Debtors', 'Asset', 0],
    ['grp_cred', 'Sundry Creditors', 'Liability', 0],
    ['grp_sales', 'Sales Accounts', 'Income', 1],
    ['grp_pur', 'Purchase Accounts', 'Expense', 1],
    ['grp_duty', 'Duties & Taxes', 'Liability', 0],
    ['grp_bank', 'Bank Accounts', 'Asset', 0],
    ['grp_inc', 'Indirect Incomes', 'Income', 0],
    ['grp_exp', 'Indirect Expenses', 'Expense', 0]
  ] as const;
  for (const g of groups) {
    db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default) VALUES (?, ?, ?, ?, 1)`).run(...g);
  }
  const ledgers = [
    ['led_cust', 'Buyer Corp', 'grp_debt', '29AAACB1111F1Z1', '29', null, 'valid', 'company', 0],
    ['led_supp', 'Supplier Ltd', 'grp_cred', '29AAACS2222F1Z2', '29', 'AAACS2222F', 'valid', 'company', 0],
    ['led_vend_ind', 'Rao Contractor', 'grp_cred', null, '29', 'ABCDE1234F', 'valid', 'individual', 0],
    ['led_vend_nopan', 'Unreg Contractor', 'grp_cred', null, '29', null, 'not_available', 'individual', 0],
    ['led_sales', 'GST Sales', 'grp_sales', null, '29', null, 'valid', null, 0],
    ['led_pur', 'GST Purchases', 'grp_pur', null, '29', null, 'valid', null, 0],
    ['led_cgst', 'CGST 9%', 'grp_duty', null, '29', null, 'valid', null, 0],
    ['led_sgst', 'SGST 9%', 'grp_duty', null, '29', null, 'valid', null, 0],
    ['led_bank', 'SBI Trust Bank', 'grp_bank', null, '29', null, 'valid', null, 1],
    ['led_don', 'Donations Received', 'grp_inc', null, '29', null, 'valid', null, 0],
    ['led_relief', 'Charitable Relief Exp', 'grp_exp', null, '29', null, 'valid', null, 0]
  ] as const;
  for (const l of ledgers) {
    db.prepare(`INSERT OR IGNORE INTO ledgers (id, name, group_id, gstin, state_code, pan, pan_status, deductee_type, is_bank_or_cash, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`).run(...l);
  }
}

describe('Phase 3: TDS, GST, Income Tax & Trust Compliance Accuracy', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    runMigrations(db, ':memory:', MIGRATIONS_DIR);
    seedPhase3Company(db);
  });

  afterEach(() => {
    db.close();
  });

  it('B1: fixes Q4 (Jan-Mar) YTD TDS, Sec 206AA threshold order, and cumulative catch-up', () => {
    // 1. Small No-PAN bill under single & annual threshold -> exempt
    const smallNoPan = calculateTds(db, {
      partyId: 'led_vend_nopan',
      sectionCode: '194C',
      invoiceAmountPaise: 50000, // Rs 500
      date: '2026-08-10'
    });
    expect(smallNoPan.applicable).toBe(false);
    expect(smallNoPan.tdsPaise).toBe(0);

    // 2. Vendor billed Rs 80,000 across Q1-Q3 (below 1,00,000 annual limit) -> Q4 bill Rs 25,000 crosses threshold
    const q1Pur = postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      voucherNumber: 'P-1',
      date: '2026-06-01',
      partyLedgerId: 'led_vend_ind',
      subtotalPaise: 8000000,
      totalPaise: 8000000,
      entries: [
        { ledgerId: 'led_pur', type: 'Dr', amountPaise: 8000000 },
        { ledgerId: 'led_vend_ind', type: 'Cr', amountPaise: 8000000 }
      ]
    });
    recordTdsDeduction(db, {
      voucherId: q1Pur.voucherId!,
      partyId: 'led_vend_ind',
      sectionCode: '194C',
      basePaise: 8000000,
      rateBp: 0,
      tdsPaise: 0,
      deductedOn: '2026-06-01'
    });

    const q4Bill = calculateTds(db, {
      partyId: 'led_vend_ind',
      sectionCode: '194C',
      invoiceAmountPaise: 2500000, // Rs 25,000 on Feb 15, 2027 (Q4 of FY 2026-27!)
      date: '2027-02-15',
      includeCumulativeCatchUp: true
    });
    expect(q4Bill.applicable).toBe(true);
    expect(q4Bill.tdsPaise).toBe(105000); // 1% of (80,000 + 25,000) = Rs 1,050 catch-up
  });

  it('B2 & B3: preserves exact paise & stock units, separates supplier Debit Notes, detects 2B head mismatch & auto-logs GST lines', () => {
    // 1. Post Sales with decimal rupee amounts (Rs 99.99 + 9.00 CGST + 9.00 SGST = 117.99) & 2.5 KGS
    const sale = postVoucher(db, {
      voucherTypeId: 'vtype_sales',
      voucherType: 'Sales',
      date: '2026-05-10',
      partyLedgerId: 'led_cust',
      subtotalPaise: 9999,
      cgstPaise: 900,
      sgstPaise: 900,
      totalPaise: 11799,
      entries: [
        { ledgerId: 'led_cust', type: 'Dr', amountPaise: 11799 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 9999 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 900 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 900 }
      ],
      stockMovements: [
        { itemId: 'item_chem', movementType: 'OUT', qtyMilli: 2500, ratePaise: 4000, amountPaise: 9999, gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, totalPaise: 11799 }
      ]
    });
    expect(sale.success).toBe(true);

    // Auto-recorded voucher_gst_lines check
    const autoLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ?').all(sale.voucherId) as any[];
    expect(autoLines.length).toBe(1);
    expect(autoLines[0].taxable_paise).toBe(9999);

    // E-Way Bill preserves exact paise + 2.5 KGS unit even with voucher_gst_lines!
    const eway = generateEwayBillJson(db, sale.voucherId!);
    expect(eway.billLists[0].totInvValue).toBe(117.99);
    expect(eway.billLists[0].itemList[0].quantity).toBe(2.5);
    expect(eway.billLists[0].itemList[0].qtyUnit).toBe('KGS');
    const einv = generateEinvoiceJson(db, sale.voucherId!);
    expect(einv.ValDtls.AssVal).toBe(99.99);
    expect(einv.ItemList[0].Unit).toBe('KGS');

    // GSTR-1 JSON preserves exact paise
    const g1 = generateGstr1Summary(db, { filingPeriod: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' });
    const g1Json = JSON.parse(exportGstr1Json(g1));
    expect(g1Json.b2b[0].inv[0].val).toBe(117.99);
    expect(g1Json.hsn.data[0].qty).toBe(2.5);

    // 2. Purchase Rs 10,000 + CGST 900 + SGST 900, then Supplier Debit Note Rs 2,000 + CGST 180 + SGST 180
    const pur = postVoucher(db, {
      voucherTypeId: 'vtype_purchase',
      voucherType: 'Purchase',
      voucherNumber: 'PUR-01',
      referenceNo: 'SUP-INV-1',
      date: '2026-05-12',
      partyLedgerId: 'led_supp',
      subtotalPaise: 1000000,
      cgstPaise: 90000,
      sgstPaise: 90000,
      totalPaise: 1180000,
      entries: [
        { ledgerId: 'led_pur', type: 'Dr', amountPaise: 1000000 },
        { ledgerId: 'led_cgst', type: 'Dr', amountPaise: 90000 },
        { ledgerId: 'led_sgst', type: 'Dr', amountPaise: 90000 },
        { ledgerId: 'led_supp', type: 'Cr', amountPaise: 1180000 }
      ]
    });
    expect(pur.success).toBe(true);

    const purRetDn = postVoucher(db, {
      voucherTypeId: 'vtype_debit_note',
      voucherType: 'Debit Note',
      date: '2026-05-15',
      partyLedgerId: 'led_supp', // Sundry Creditors -> Purchase Return!
      subtotalPaise: 200000,
      cgstPaise: 18000,
      sgstPaise: 18000,
      totalPaise: 236000,
      entries: [
        { ledgerId: 'led_supp', type: 'Dr', amountPaise: 236000 },
        { ledgerId: 'led_pur', type: 'Cr', amountPaise: 200000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 18000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 18000 }
      ]
    });
    expect(purRetDn.success).toBe(true);

    const g1AfterDn = generateGstr1Summary(db, { filingPeriod: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' });
    expect(g1AfterDn.cdnr.length).toBe(0); // Supplier DN excluded from Outward GSTR-1!

    const g3b = generateGstr3bSummary(db, { filingPeriod: '052026', fromDate: '2026-05-01', toDate: '2026-05-31' });
    expect(g3b.table4.itc_reversed_others.camt_paise).toBe(18000);
    expect(g3b.table4.net_itc_paise.camt_paise).toBe(72000); // 90,000 - 18,000
    expect(JSON.parse(exportGstr3bJson(g3b)).itc_elg.itc_rev[0].camt).toBe(180);

    // 3. GSTR-2B flags IGST vs CGST/SGST tax head mismatch even if taxable value matches
    importGstr2bLines(db, '052026', [
      { gstin: '29AAACS2222F1Z2', invoiceNo: 'SUP-INV-1', invoiceDate: '2026-05-12', invoiceValuePaise: 1180000, taxableValuePaise: 1000000, igstPaise: 180000, cgstPaise: 0, sgstPaise: 0 }
    ]);
    const rec = reconcileGstr2bWithBooks(db, '052026');
    expect(rec.mismatchCount).toBe(1);
    expect(rec.matchedCount).toBe(0);
  });

  it('B4 & B5: reads SQLite FY 2025-26 tax slabs + 87A & auto-posts audited Trust vouchers', () => {
    // 1. Budget FY 2025-26: Rs 12,00,000 taxable -> 0 tax due to Sec 87A
    const tax12L = computeIncomeTax(db, {
      entityType: 'proprietorship',
      financialYear: '2025-26',
      fyId: 'fy_2025_26',
      netProfitAsPerBooksPaise: 120000000,
      taxRegime: 'NEW_2025'
    });
    expect(tax12L.regime).toBe('NEW_2025');
    expect(tax12L.grossTaxPaise).toBe(0);

    // Rs 16,00,000 -> 0 + 20,000 + 40,000 + 60,000 = Rs 1,20,000 gross + 4% cess = Rs 1,24,800
    const tax16L = computeIncomeTax(db, {
      entityType: 'proprietorship',
      financialYear: '2025-26',
      fyId: 'fy_2025_26',
      netProfitAsPerBooksPaise: 160000000,
      taxRegime: 'NEW_2025'
    });
    expect(tax16L.grossTaxPaise).toBe(12000000);
    expect(tax16L.totalTaxLiabilityPaise).toBe(12480000);

    // Company Sec 115BAA 22%
    const comp22 = computeIncomeTax(db, {
      entityType: 'company',
      financialYear: '2025-26',
      fyId: 'fy_2025_26',
      netProfitAsPerBooksPaise: 10000000,
      taxRegime: 'SEC_115BAA'
    });
    expect(comp22.taxRateBp).toBe(2200);

    // 2. Trust Fund & Donation auto-posts Receipt/Payment vouchers + audit_edit_log
    const fund = saveTrustFund(db, { name: 'Relief Fund', fundType: 'EARMARKED', openingBalancePaise: 0 });
    const don = recordDonationReceipt(db, {
      donorName: 'Kind Trust Patron',
      donorPan: 'ABCDE1234F',
      fundId: fund.id,
      donationDate: '2026-06-01',
      amountPaise: 500000,
      bankOrCashLedgerId: 'led_bank',
      counterLedgerId: 'led_don'
    });
    expect(don.voucherId).toBeTruthy();

    const moved = recordFundMovement(db, {
      fundId: fund.id,
      kind: 'UTILIZED',
      amountPaise: 200000,
      date: '2026-06-05',
      bankOrCashLedgerId: 'led_bank',
      counterLedgerId: 'led_relief'
    });
    expect(moved.voucherId).toBeTruthy();

    const auditCount = (db.prepare(`SELECT COUNT(*) AS c FROM audit_edit_log WHERE entity_type IN ('TRUST_FUND', 'TRUST_DONATION')`).get() as any).c;
    expect(auditCount).toBe(3);
  });
});
