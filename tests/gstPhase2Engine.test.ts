import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher, cancelVoucher } from '../electron/engine/postVoucher';
import { generateGstr1Summary, exportGstr1Json } from '../electron/engine/gst/gstr1Engine';
import { generateEinvoiceJson, generateEwayBillJson, recordEinvoiceResponse } from '../electron/engine/gst/ewayAndEinvoiceEngine';
import { getGstAuditComparison } from '../electron/engine/gst/gstReconciliationEngine';
import { saveGstRate, listGstRates, saveCompanyGstRegistration, getCompanyGstRegistrations } from '../electron/engine/gst/gstMasters';

describe('Phase 2 Engine: Complete GSTR-1 All Tables, E-Invoice Fallback & Books Reconciliation', () => {
  let db: SqliteDatabase;
  const dbPath = path.resolve(__dirname, 'test_phase2_gst.db');
  const migrationsDir = path.resolve(__dirname, '../electron/migrations');

  beforeEach(() => {
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
    db = new Database(dbPath);
    runMigrations(db, dbPath, migrationsDir);

    db.prepare(`
      INSERT INTO settings (id, company_name, trade_name, gstin, state, state_code, address, financial_year_start, financial_year_end, books_beginning_from, base_currency_symbol)
      VALUES ('comp_1', 'Apex Traders LLP', 'Apex Traders', '27AABCA1234F1Z5', 'Maharashtra', '27', '12 MG Road Mumbai', '2026-04-01', '2027-03-31', '2026-04-01', '₹')
    `).run();

    db.prepare(`
      INSERT INTO account_groups (id, name, nature) VALUES
        ('grp_debtors', 'Sundry Debtors', 'Asset'),
        ('grp_sales', 'Sales Accounts', 'Income'),
        ('grp_duties', 'Duties & Taxes', 'Liability')
    `).run();

    db.prepare(`
      INSERT INTO ledgers (id, name, group_id, gstin, state, state_code) VALUES
        ('led_b2b', 'Reliance Retail Ltd', 'grp_debtors', '27AAACR5055K1Z1', 'Maharashtra', '27'),
        ('led_b2cl', 'Walkin Delhi HighValue', 'grp_debtors', NULL, 'Delhi', '07'),
        ('led_nil', 'Exempt Grain Buyer', 'grp_debtors', NULL, 'Maharashtra', '27'),
        ('led_sales', 'GST Sales', 'grp_sales', NULL, NULL, NULL),
        ('led_cgst', 'CGST', 'grp_duties', NULL, NULL, NULL),
        ('led_sgst', 'SGST', 'grp_duties', NULL, NULL, NULL),
        ('led_igst', 'IGST', 'grp_duties', NULL, NULL, NULL)
    `).run();

    db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_nos', 'Numbers', 'Nos', 0)`).run();
    db.prepare(`
      INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent) VALUES
        ('itm_18', 'Laptop Pro', 'u_nos', '8471', 18),
        ('itm_0', 'Organic Rice', 'u_nos', '1006', 0)
    `).run();
  });

  afterEach(() => {
    db.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it('populates B2B, B2CL, Nil, CDNR Credit Note, and Document Cancelled counts in GSTR-1 + full JSON', () => {
    // 1. Registered B2B sale
    const b2b = postVoucher(db, {
      voucherTypeId: 'vtype_sales', voucherType: 'Sales', voucherNumber: 'INV-001',
      date: '2026-07-05', partyLedgerId: 'led_b2b', isInterState: false,
      subtotalPaise: 100000, cgstPaise: 9000, sgstPaise: 9000, totalPaise: 118000,
      entries: [
        { ledgerId: 'led_b2b', type: 'Dr', amountPaise: 118000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 9000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 9000 }
      ],
      stockMovements: [
        { itemId: 'itm_18', movementType: 'OUT', qtyMilli: 1000, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 18, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000 }
      ]
    });
    expect(b2b.success).toBe(true);

    // 2. Unregistered interstate B2CL (> Rs 2.5L)
    postVoucher(db, {
      voucherTypeId: 'vtype_sales', voucherType: 'Sales', voucherNumber: 'INV-002',
      date: '2026-07-06', partyLedgerId: 'led_b2cl', isInterState: true,
      subtotalPaise: 30000000, igstPaise: 5400000, totalPaise: 35400000,
      entries: [
        { ledgerId: 'led_b2cl', type: 'Dr', amountPaise: 35400000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 30000000 },
        { ledgerId: 'led_igst', type: 'Cr', amountPaise: 5400000 }
      ],
      stockMovements: [
        { itemId: 'itm_18', movementType: 'OUT', qtyMilli: 1000, ratePaise: 30000000, amountPaise: 30000000, gstRatePercent: 18, cgstPaise: 0, sgstPaise: 0, igstPaise: 5400000, totalPaise: 35400000 }
      ]
    });

    // 3. 0% Nil supply
    postVoucher(db, {
      voucherTypeId: 'vtype_sales', voucherType: 'Sales', voucherNumber: 'INV-003',
      date: '2026-07-07', partyLedgerId: 'led_nil', isInterState: false,
      subtotalPaise: 50000, totalPaise: 50000,
      entries: [
        { ledgerId: 'led_nil', type: 'Dr', amountPaise: 50000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 50000 }
      ],
      stockMovements: [
        { itemId: 'itm_0', movementType: 'OUT', qtyMilli: 2000, ratePaise: 25000, amountPaise: 50000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 50000 }
      ]
    });

    // 4. Cancelled Sales Invoice
    const cancInv = postVoucher(db, {
      voucherTypeId: 'vtype_sales', voucherType: 'Sales', voucherNumber: 'INV-004',
      date: '2026-07-08', partyLedgerId: 'led_nil', isInterState: false,
      subtotalPaise: 10000, totalPaise: 10000,
      entries: [
        { ledgerId: 'led_nil', type: 'Dr', amountPaise: 10000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 10000 }
      ]
    });
    cancelVoucher(db, cancInv.voucherId!, 'Test cancel', 'Owner');

    // 5. Credit Note to Registered Buyer (CDNR)
    postVoucher(db, {
      voucherTypeId: 'vtype_credit_note', voucherType: 'Credit Note', voucherNumber: 'CN-001',
      date: '2026-07-10', partyLedgerId: 'led_b2b', isInterState: false,
      subtotalPaise: 20000, cgstPaise: 1800, sgstPaise: 1800, totalPaise: 23600,
      entries: [
        { ledgerId: 'led_sales', type: 'Dr', amountPaise: 20000 },
        { ledgerId: 'led_cgst', type: 'Dr', amountPaise: 1800 },
        { ledgerId: 'led_sgst', type: 'Dr', amountPaise: 1800 },
        { ledgerId: 'led_b2b', type: 'Cr', amountPaise: 23600 }
      ],
      stockMovements: [
        { itemId: 'itm_18', movementType: 'IN', qtyMilli: 1000, ratePaise: 20000, amountPaise: 20000, gstRatePercent: 18, cgstPaise: 1800, sgstPaise: 1800, igstPaise: 0, totalPaise: 23600 }
      ]
    });

    const s1 = generateGstr1Summary(db, { fromDate: '2026-07-01', toDate: '2026-07-31', filingPeriod: '072026' });
    expect(s1.b2b).toHaveLength(1);
    expect(s1.b2cl).toHaveLength(1);
    expect(s1.nil.nil_amt_paise).toBe(50000);
    expect(s1.cdnr).toHaveLength(1);
    expect(s1.cdnr[0].ntty).toBe('C');

    const salesDocs = s1.doc_issue.doc_det.find((d) => d.doc_typ === 'Invoices for outward supply')!;
    expect(salesDocs.totnum).toBe(4);
    expect(salesDocs.canc).toBe(1);
    expect(salesDocs.net_issue).toBe(3);

    const parsedJson = JSON.parse(exportGstr1Json(s1));
    expect(parsedJson.b2b).toHaveLength(1);
    expect(parsedJson.b2cl).toHaveLength(1);
    expect(parsedJson.cdnr).toHaveLength(1);
    expect(parsedJson.nil.inv[0].nil_amt).toBe(500);
  });

  it('builds E-Invoice/E-Way JSON from settings & stock_movements fallback, records IRN & compares Books', () => {
    const sale = postVoucher(db, {
      voucherTypeId: 'vtype_sales', voucherType: 'Sales', voucherNumber: 'INV-009',
      date: '2026-07-12', partyLedgerId: 'led_b2b', isInterState: false,
      subtotalPaise: 100000, cgstPaise: 9000, sgstPaise: 9000, totalPaise: 118000,
      entries: [
        { ledgerId: 'led_b2b', type: 'Dr', amountPaise: 118000 },
        { ledgerId: 'led_sales', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'led_cgst', type: 'Cr', amountPaise: 9000 },
        { ledgerId: 'led_sgst', type: 'Cr', amountPaise: 9000 }
      ],
      stockMovements: [
        { itemId: 'itm_18', movementType: 'OUT', qtyMilli: 1000, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 18, cgstPaise: 9000, sgstPaise: 9000, igstPaise: 0, totalPaise: 118000 }
      ]
    });

    const eInv = generateEinvoiceJson(db, sale.voucherId!);
    expect(eInv.SellerDtls.Gstin).toBe('27AABCA1234F1Z5');
    expect(eInv.ItemList).toHaveLength(1);
    expect(eInv.ItemList[0].PrdDesc).toBe('Laptop Pro');

    const ewb = generateEwayBillJson(db, sale.voucherId!);
    expect(ewb.billLists[0].itemList[0].hsnCode).toBe(8471);

    recordEinvoiceResponse(db, {
      voucherId: sale.voucherId!,
      irn: 'a'.repeat(64),
      ackNo: '11223344',
      ackDate: '2026-07-12'
    });

    const audit = getGstAuditComparison(db, { fromDate: '2026-07-01', toDate: '2026-07-31', filingPeriod: '072026' });
    expect(audit.outward.outwardDiffPaise).toBe(0);
    expect(audit.dispatchQueue[0].irn).toBe('a'.repeat(64));

    saveCompanyGstRegistration(db, { gstin: '29AABCA1234F1Z1', legalName: 'Apex Traders LLP', stateCode: '29', isDefault: false });
    expect(getCompanyGstRegistrations(db)).toHaveLength(1);

    saveGstRate(db, { hsnOrSac: '8471', description: 'Computers', rateBp: 1800, effectiveFrom: '2026-04-01' });
    expect(listGstRates(db)).toHaveLength(1);
  });
});
