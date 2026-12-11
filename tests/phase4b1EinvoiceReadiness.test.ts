/**
 * LekhaPro: Phase 4B-1 — e-Invoice Readiness Checker & Placeholder-Free Export Tests
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { checkEinvoiceReadiness } from '../electron/engine/gst/einvoiceReadinessChecker';
import { buildEinvoiceInv01Payload } from '../electron/engine/gst/einvoicePayloadBuilder';
import { generateEinvoiceJson } from '../electron/engine/gst/ewayAndEinvoiceEngine';

describe('Phase 4B-1: e-Invoice Readiness Checker & Blocked Export Cases', () => {
  it('catches every problem type with plain-English messages and fix-it links', () => {
    const res = checkEinvoiceReadiness({
      supplyType: 'B2B',
      docType: 'CRN',
      docNo: '0BAD-DOC-NUMBER-OVER-16-CHARS',
      docDate: '2026-12-25',
      asOfDate: '2026-12-11',
      seller: {
        gstin: SAMPLE_IDENTITY.invalidSampleGstin,
        legalName: 'Company',
        address1: 'Business Premises',
        location: 'India',
        pinCode: '400001',
        stateCode: '29'
      },
      buyer: {
        gstin: 'URP',
        legalName: 'AB',
        address1: 'Buyer Premises',
        location: '',
        pinCode: '12345',
        stateCode: '27',
        placeOfSupply: '00'
      },
      items: [
        {
          slNo: 1,
          productDesc: 'Bolt',
          hsnCode: '9999',
          qtyMilli: 0,
          unitCode: 'X',
          unitPricePaise: 10000,
          taxablePaise: 0,
          gstRateBp: 1800,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalItemPaise: 0
        }
      ],
      totalInvoicePaise: 99999,
      companyTurnoverPaise: 600_000_000,
      ewayTransport: { distanceKm: 0 }
    });

    expect(res.ready).toBe(false);
    const codes = res.problems.map((p) => p.code);
    expect(codes).toContain('INVOICE_NO_INVALID');
    expect(codes).toContain('INVOICE_DATE_FUTURE');
    expect(codes).toContain('SELLER_GSTIN_OR_STATE_INVALID');
    expect(codes).toContain('SELLER_NAME_INVALID');
    expect(codes).toContain('SELLER_ADDR_INVALID');
    expect(codes).toContain('SELLER_PIN_INVALID');
    expect(codes).toContain('BUYER_GSTIN_OR_STATE_INVALID');
    expect(codes).toContain('BUYER_ADDR_INVALID');
    expect(codes).toContain('BUYER_PIN_INVALID');
    expect(codes).toContain('PLACE_OF_SUPPLY_INVALID');
    expect(codes).toContain('PRECEDING_REF_MISSING');
    expect(codes).toContain('EWAY_DISTANCE_REQUIRED');
    expect(codes).toContain('HSN_MISSING_OR_INVALID');
    expect(codes).toContain('UNIT_CODE_INVALID');
    expect(codes).toContain('NON_POSITIVE_LINE');
    expect(codes).toContain('INVOICE_TOTALS_MISMATCH');

    expect(() =>
      buildEinvoiceInv01Payload({
        supplyType: 'B2B',
        docType: 'INV',
        docNo: 'INV-1',
        docDate: '2026-12-10',
        seller: { gstin: '', legalName: '', address1: '', location: '', pinCode: '', stateCode: '29' },
        buyer: { gstin: '', legalName: '', address1: '', location: '', pinCode: '', stateCode: '29' },
        items: [],
        totalInvoicePaise: 0
      })
    ).toThrow(/readiness check failed/i);
  });

  it('enforces 6-digit HSN when company turnover > Rs 5 Cr and allows 4-digit HSN when <= Rs 5 Cr', () => {
    const base = {
      supplyType: 'B2B' as const,
      docType: 'INV' as const,
      docNo: 'INV-101',
      docDate: '2026-12-10',
      seller: { gstin: SAMPLE_IDENTITY.companyGstinKarnataka, legalName: SAMPLE_IDENTITY.companyName, address1: 'No 24 HSR Layout', location: 'Bengaluru', pinCode: '560102', stateCode: '29' },
      buyer: { gstin: '29AAFFC8126N1ZZ', legalName: 'Kiran Enterprises', address1: 'No 18 12th Cross', location: 'Bengaluru', pinCode: '560003', stateCode: '29', placeOfSupply: '29' },
      items: [{ slNo: 1, productDesc: 'Steel Bar', hsnCode: '7214', qtyMilli: 1000, unitCode: 'NOS', unitPricePaise: 10000, taxablePaise: 10000, gstRateBp: 1800, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalItemPaise: 11800 }],
      totalInvoicePaise: 11800
    };

    expect(checkEinvoiceReadiness({ ...base, companyTurnoverPaise: 400_000_000 }).ready).toBe(true);
    const over5Cr = checkEinvoiceReadiness({ ...base, companyTurnoverPaise: 600_000_000 });
    expect(over5Cr.ready).toBe(false);
    expect(over5Cr.problems[0].code).toBe('HSN_6_DIGIT_REQUIRED');
  });

  it('blocks DB e-invoice generation when party PIN is missing (no silent placeholders)', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p4b1_'));
    const dbPath = path.join(tempDir, 'Test4B1.lekha');
    const db = new Database(dbPath) as unknown as SqliteDatabase;
    try {
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare("UPDATE settings SET company_name = ?, gstin = ?, state = 'Karnataka', state_code = '29', city = 'Bengaluru', pincode = '560102', address = 'No 24 HSR Layout' WHERE id = 'current'")
        .run(SAMPLE_IDENTITY.companyName, SAMPLE_IDENTITY.companyGstinKarnataka);
      db.prepare("INSERT INTO ledgers (id, name, group_id, gstin, state, state_code, city, pincode, address) VALUES ('led_b', 'Kiran Enterprises', 'grp_sundry_debtors', '29AAFFC8126N1ZZ', 'Karnataka', '29', 'Bengaluru', NULL, 'No 18 12th Cross')").run();
      db.prepare("INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, subtotal_paise, cgst_paise, sgst_paise, total_paise) VALUES ('v1', 'vtype_sales', 'Sales', 'INV-55', '2026-12-10', 'led_b', 10000, 900, 900, 11800)").run();
      db.prepare("INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, taxable_paise, rate_bp, cgst_paise, sgst_paise, supply_type, created_at) VALUES ('gl1', 'v1', 1, '721420', 10000, 1800, 900, 900, 'B2B', CURRENT_TIMESTAMP)").run();

      expect(() => generateEinvoiceJson(db, 'v1')).toThrow(/Party PIN Code/);
    } finally {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
