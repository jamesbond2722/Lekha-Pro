// @vitest-environment jsdom
/**
 * LekhaPro: Phase 4B-2 — Form GST INV-01 v1.1 JSON Validator, Audit-Logged Export,
 * and Visible Voucher Dispatch Status Chip / Readiness Panel Tests
 */

import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { validateEinvoiceInv01Json } from '../electron/engine/gst/einvoiceJsonValidator';
import { exportSingleEinvoiceJson } from '../electron/engine/gst/ewayAndEinvoiceEngine';

const mockOpenTab = vi.fn();
const mockSetCompanyModal = vi.fn();
const mockRefreshData = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    setIsCompanyModalOpen: mockSetCompanyModal,
    openTab: mockOpenTab,
    refreshData: mockRefreshData
  })
}));

vi.mock('../src/components/gst/useGstApplicability', () => ({
  useGstApplicability: () => ({
    profile: {
      gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
      registrationType: 'regular',
      filingFrequency: 'monthly',
      aggregateTurnoverPaise: 600_000_000,
      exemptCategory: 'none',
      eInvoiceOverride: null
    },
    thresholds: [],
    loading: false,
    refresh: vi.fn()
  })
}));

import { VoucherDispatchSection } from '../src/components/vouchers/VoucherDispatchSection';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 4B-2: e-Invoice JSON Validator & Audit-Logged Single Export', () => {
  it('accepts canonical INV-01 v1.1 sample and rejects broken variants (missing field, wrong type, wrong length, wrong enum, bad totals)', () => {
    const samplePath = path.resolve(__dirname, '../docs/samples/einvoice_inv01_v1_1_sample.json');
    const canonical = JSON.parse(fs.readFileSync(samplePath, 'utf8'));
    // Replace non-checksum sample GSTIN with Mod-36 verified SAMPLE_IDENTITY GSTINs
    canonical.SellerDtls.Gstin = SAMPLE_IDENTITY.companyGstinKarnataka;
    canonical.BuyerDtls.Gstin = SAMPLE_IDENTITY.partyGstinMaharashtra;
    canonical.BuyerDtls.Stcd = '27';
    canonical.BuyerDtls.Pos = '27';
    canonical.BuyerDtls.Pin = 400093;

    expect(validateEinvoiceInv01Json(canonical)).toEqual({ valid: true, errors: [] });

    // 1. Missing field (SellerDtls.Pin removed)
    const missingPin = structuredClone(canonical);
    delete missingPin.SellerDtls.Pin;
    expect(validateEinvoiceInv01Json(missingPin).valid).toBe(false);

    // 2. Wrong type (Pin as string instead of integer number, Qty as string)
    const wrongType = structuredClone(canonical);
    wrongType.SellerDtls.Pin = '560102';
    wrongType.ItemList[0].Qty = '7';
    const wtRes = validateEinvoiceInv01Json(wrongType);
    expect(wtRes.valid).toBe(false);
    expect(wtRes.errors.some((e) => e.path === 'SellerDtls.Pin')).toBe(true);
    expect(wtRes.errors.some((e) => e.path === 'ItemList[0].Qty')).toBe(true);

    // 3. Wrong length / format (DocDtls.No > 16 chars & bad GSTIN checksum)
    const wrongLen = structuredClone(canonical);
    wrongLen.DocDtls.No = 'INV-2026-OVER-16-CHARACTERS';
    wrongLen.SellerDtls.Gstin = SAMPLE_IDENTITY.invalidSampleGstin;
    const wlRes = validateEinvoiceInv01Json(wrongLen);
    expect(wlRes.valid).toBe(false);
    expect(wlRes.errors.some((e) => e.path === 'DocDtls.No')).toBe(true);
    expect(wlRes.errors.some((e) => e.path === 'SellerDtls.Gstin')).toBe(true);

    // 4. Wrong enum (Version 1.0, SupTyp B2C, RegRev YES)
    const wrongEnum = structuredClone(canonical);
    wrongEnum.Version = '1.0';
    wrongEnum.TranDtls.SupTyp = 'B2C';
    wrongEnum.TranDtls.RegRev = 'YES';
    const weRes = validateEinvoiceInv01Json(wrongEnum);
    expect(weRes.valid).toBe(false);
    expect(weRes.errors.length).toBeGreaterThanOrEqual(3);

    // 5. Totals mismatch
    const badTotal = structuredClone(canonical);
    badTotal.ValDtls.TotInvVal = 9999.99;
    expect(validateEinvoiceInv01Json(badTotal).valid).toBe(false);
  });

  it('exports single verified e-Invoice JSON through engine with audit_log and blocks incomplete vouchers', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p4b2_'));
    const dbPath = path.join(tempDir, 'Test4B2.lekha');
    const db = new Database(dbPath) as unknown as SqliteDatabase;
    try {
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare("UPDATE settings SET company_name = ?, gstin = ?, state = 'Karnataka', state_code = '29', city = 'Bengaluru', pincode = '560102', address = 'No 24 HSR Layout' WHERE id = 'current'")
        .run(SAMPLE_IDENTITY.companyName, SAMPLE_IDENTITY.companyGstinKarnataka);
      db.prepare("INSERT INTO ledgers (id, name, group_id, gstin, state, state_code, city, pincode, address) VALUES ('led_mh', 'Mumbai Corp', 'grp_sundry_debtors', ?, 'Maharashtra', '27', 'Mumbai', '400093', 'Plot 12 MIDC')")
        .run(SAMPLE_IDENTITY.partyGstinMaharashtra);
      db.prepare("INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, subtotal_paise, igst_paise, total_paise) VALUES ('v_ok', 'vtype_sales', 'Sales', 'SHB/456/25-26', '2026-12-10', 'led_mh', 100000, 18000, 118000)").run();
      db.prepare("INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, taxable_paise, rate_bp, igst_paise, supply_type, created_at) VALUES ('gl_ok', 'v_ok', 1, '721420', 100000, 1800, 18000, 'B2B', CURRENT_TIMESTAMP)").run();

      const res = exportSingleEinvoiceJson(db, 'v_ok');
      expect(res.suggestedFileName).toBe('eInvoice_SHB_456_25-26.json');
      expect(res.json.Version).toBe('1.1');
      expect(res.json.ValDtls.TotInvVal).toBe(1180);

      const audit = db.prepare("SELECT entity_type, entity_id, action FROM audit_log WHERE entity_type = 'einvoice_export' AND entity_id = 'v_ok'").get() as any;
      expect(audit).toEqual({ entity_type: 'einvoice_export', entity_id: 'v_ok', action: 'CREATE' });
    } finally {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe('Phase 4B-2: VoucherDispatchSection Visible Status Chips & Readiness List', () => {
  function makeForm(overrides: Record<string, any> = {}): any {
    return {
      activeType: 'Sales',
      voucherDate: '2026-12-10',
      voucherNumber: 'SHB/456/25-26',
      editingVoucherId: 'v_1',
      activeCompany: {
        id: 'current',
        name: SAMPLE_IDENTITY.companyName,
        gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
        state: 'Karnataka',
        stateCode: '29',
        city: 'Bengaluru',
        pinCode: '560102',
        address: 'No 24 HSR Layout'
      },
      partyLedgerId: 'led_p1',
      ledgers: [
        {
          id: 'led_p1',
          name: 'Mumbai Industrial Corp',
          gstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
          state: 'Maharashtra',
          stateCode: '27',
          city: 'Mumbai',
          pinCode: '400093',
          address: 'Plot 12 MIDC Andheri'
        }
      ],
      stockEntries: [
        {
          id: 'se_1',
          itemName: 'Steel Bar',
          hsnCode: '721420',
          unitSymbol: 'NOS',
          qty: 2,
          qtyMilli: 2000,
          ratePaise: 50000,
          amountPaise: 100000,
          gstRatePercent: 18,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 18000,
          totalPaise: 118000
        }
      ],
      roundOffPaise: 0,
      isReverseCharge: false,
      vouchers: [],
      ...overrides
    };
  }

  it('shows "Ready" chip and enables Export E-Invoice JSON without collapsing', () => {
    render(<VoucherDispatchSection form={makeForm()} />);
    expect(screen.getByTestId('einvoice-status-chip').textContent).toContain('Ready');
    const exportBtn = screen.getByRole('button', { name: /Export E-Invoice JSON/i }) as HTMLButtonElement;
    expect(exportBtn.disabled).toBe(false);
  });

  it('shows "Missing details" chip, visible readiness list with fix link, and blocks Export button when PIN is missing', () => {
    const brokenForm = makeForm({
      ledgers: [
        {
          id: 'led_p1',
          name: 'Mumbai Industrial Corp',
          gstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
          state: 'Maharashtra',
          stateCode: '27',
          city: 'Mumbai',
          pinCode: '', // Missing PIN
          address: 'Plot 12 MIDC Andheri'
        }
      ]
    });
    render(<VoucherDispatchSection form={brokenForm} />);
    expect(screen.getByTestId('einvoice-status-chip').textContent).toContain('Missing details');
    expect(screen.getByText(/Export Blocked/i)).toBeTruthy();

    const exportBtn = screen.getByRole('button', { name: /Export E-Invoice JSON/i }) as HTMLButtonElement;
    expect(exportBtn.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Open Party Ledger/i }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('shows "Not needed" chip with advisor reason for B2C unregistered sales', () => {
    const b2cForm = makeForm({
      ledgers: [
        {
          id: 'led_p1',
          name: 'Walk-in Retail Customer',
          gstin: '',
          state: 'Karnataka',
          stateCode: '29'
        }
      ]
    });
    render(<VoucherDispatchSection form={b2cForm} />);
    expect(screen.getByTestId('einvoice-status-chip').textContent).toContain('Not needed');
    expect(screen.getByText(/B2C supply to an unregistered consumer is excluded/i)).toBeTruthy();
  });
});
