// @vitest-environment jsdom
/**
 * LekhaPro: Phase 5B — NIC IRP Portal Result Import (Full Success, Partial Success,
 * Duplicates, Wrong Company, Mismatched Totals, Same Invoice No Across Two FYs,
 * Corrupt/Empty File), Error Code Mapping, IRN Locks & 24-Hour IRN Cancellation Tests
 */

import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { postVoucher } from '../electron/engine/postVoucher';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import { importEinvoicePortalResult } from '../electron/engine/gst/einvoiceResultImporter';
import { cancelEinvoiceIrn } from '../electron/engine/gst/einvoiceLockAndCancel';
import { listEinvoiceCenterItems } from '../electron/engine/gst/einvoiceCenterQueue';

function seedB2bInvoice(
  db: SqliteDatabase,
  opts: { id: string; docNo: string; date: string; partyId: string; totalPaise?: number }
) {
  const total = opts.totalPaise ?? 11800;
  db.prepare(
    `INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, subtotal_paise, cgst_paise, sgst_paise, total_paise, einvoice_status)
     VALUES (?, 'vtype_sales', 'Sales', ?, ?, ?, 10000, 900, 900, ?, 'WAITING')`
  ).run(opts.id, opts.docNo, opts.date, opts.partyId, total);
  db.prepare(
    `INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise)
     VALUES (?, ?, 0, ?, 'Dr', ?), (?, ?, 1, 'led_sales', 'Cr', ?)`
  ).run(`ve_${opts.id}_0`, opts.id, opts.partyId, total, `ve_${opts.id}_1`, opts.id, total);
  db.prepare(
    `INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, taxable_paise, rate_bp, cgst_paise, sgst_paise, supply_type, created_at)
     VALUES (?, ?, 1, '721420', 10000, 1800, 900, 900, 'B2B', CURRENT_TIMESTAMP)`
  ).run(`gl_${opts.id}`, opts.id);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 5B: NIC IRP Portal Result Import, Error Mapping, Locks & Cancellation Window', () => {
  it('handles full & partial success, duplicates, same docNo across 2 FYs, mismatched totals, wrong company, corrupt & empty files, and backup/restore', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p5b_'));
    const dbPath = path.join(tempDir, 'Test5B.lekha');
    let db = new Database(dbPath) as unknown as SqliteDatabase;

    try {
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare("UPDATE settings SET company_name = ?, gstin = ?, state = 'Karnataka', state_code = '29', city = 'Bengaluru', pincode = '560102', address = 'No 24 HSR Layout' WHERE id = 'current'")
        .run(SAMPLE_IDENTITY.companyName, SAMPLE_IDENTITY.companyGstinKarnataka);
      db.prepare("INSERT INTO company_gst_registrations (id, gstin, legal_name, state_code, is_default, aggregate_turnover_paise, created_at, updated_at) VALUES ('reg_1', ?, ?, '29', 1, 600000000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
        .run(SAMPLE_IDENTITY.companyGstinKarnataka, SAMPLE_IDENTITY.companyName);
      db.prepare("INSERT INTO ledgers (id, name, group_id, gstin, state, state_code, city, pincode, address) VALUES ('led_ok', 'Kiran Enterprises', 'grp_sundry_debtors', '29AAFFC8126N1ZZ', 'Karnataka', '29', 'Bengaluru', '560003', 'No 18 12th Cross')").run();
      db.prepare("INSERT OR IGNORE INTO ledgers (id, name, group_id) VALUES ('led_sales', 'Sales Account', 'grp_sales')").run();

      seedB2bInvoice(db, { id: 'v_fy25', docNo: 'INV-001', date: '2025-05-10', partyId: 'led_ok' });
      seedB2bInvoice(db, { id: 'v_fy26', docNo: 'INV-001', date: '2026-05-10', partyId: 'led_ok' });
      seedB2bInvoice(db, { id: 'v_rej', docNo: 'INV-002', date: '2026-05-11', partyId: 'led_ok' });
      seedB2bInvoice(db, { id: 'v_mis', docNo: 'INV-003', date: '2026-05-12', partyId: 'led_ok', totalPaise: 11800 });

      expect(() => importEinvoicePortalResult(db, { content: '   ' })).toThrow(/empty/i);
      expect(() => importEinvoicePortalResult(db, { content: '{bad-json', fileName: 'bad.json' })).toThrow(/corrupted JSON/i);

      const wrongCoPayload = JSON.stringify([
        {
          SellerGstin: SAMPLE_IDENTITY.partyGstinMaharashtra,
          DocDtls: { Typ: 'INV', No: 'INV-001', Dt: '10/05/2026' },
          Irn: 'a'.repeat(64),
          AckNo: '112010036563310',
          AckDt: '2026-05-10 11:00:00'
        }
      ]);
      expect(() => importEinvoicePortalResult(db, { content: wrongCoPayload })).toThrow(/Wrong company GSTIN/i);

      const irn26 = 'f'.repeat(64);
      const signedQr = 'eyJhbGciOiJSUzI1NiJ9.eyJkYXRhIjoie1wiSXJuXCI6XCJmZmZcIn0ifQ.sig';
      const batchJson = JSON.stringify([
        {
          SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocDtls: { Typ: 'INV', No: 'INV-001', Dt: '10/05/2026' },
          TotInvVal: 118.0,
          Irn: irn26,
          AckNo: '112010036563310',
          AckDt: '2026-05-10 11:05:00',
          SignedQRCode: signedQr
        },
        {
          SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocDtls: { Typ: 'INV', No: 'INV-001', Dt: '10/05/2026' },
          Irn: irn26,
          AckNo: '112010036563310',
          AckDt: '2026-05-10 11:05:00'
        },
        {
          SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocDtls: { Typ: 'INV', No: 'INV-002', Dt: '11/05/2026' },
          Status: '0',
          ErrorDetails: [{ ErrorCode: '3028', ErrorMessage: 'Recipient GSTIN not found in IRP' }]
        },
        {
          SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocDtls: { Typ: 'INV', No: 'INV-003', Dt: '12/05/2026' },
          TotInvVal: 999.0,
          Irn: 'e'.repeat(64),
          AckNo: '112010036563399',
          AckDt: '2026-05-12 12:00:00'
        },
        {
          SellerGstin: SAMPLE_IDENTITY.companyGstinKarnataka,
          DocDtls: { Typ: 'INV', No: 'INV-999', Dt: '15/05/2026' },
          Irn: 'd'.repeat(64),
          AckNo: '112010036563388',
          AckDt: '2026-05-15 12:00:00'
        }
      ]);

      const sum = importEinvoicePortalResult(db, { content: batchJson, fileName: 'irp_result.json' });
      expect(sum.importedDoneCount).toBe(1);
      expect(sum.duplicateCount).toBe(1);
      expect(sum.rejectedProblemCount).toBe(1);
      expect(sum.totalMismatchCount).toBe(1);
      expect(sum.unknownCount).toBe(1);

      const v26 = db.prepare('SELECT irn, irn_ack_no, irn_ack_date, irn_qr_code, einvoice_status FROM vouchers WHERE id = ?').get('v_fy26') as any;
      expect(v26).toEqual({
        irn: irn26,
        irn_ack_no: '112010036563310',
        irn_ack_date: '2026-05-10 11:05:00',
        irn_qr_code: signedQr,
        einvoice_status: 'DONE'
      });
      const v25 = db.prepare('SELECT irn, einvoice_status FROM vouchers WHERE id = ?').get('v_fy25') as any;
      expect(v25.irn).toBeNull();
      expect(v25.einvoice_status).toBe('WAITING');

      const center = listEinvoiceCenterItems(db, { asOfDate: '2026-05-15' });
      const probRow = center.find((r) => r.voucherId === 'v_rej');
      expect(probRow?.tab).toBe('problems');
      expect(probRow?.problemMsg).toContain('[Code 3028]');

      const editBlocked = postVoucher(db, {
        id: 'v_fy26',
        voucherTypeId: 'vtype_sales',
        voucherType: 'Sales',
        voucherNumber: 'INV-001',
        date: '2026-05-10',
        partyLedgerId: 'led_ok',
        subtotalPaise: 20000,
        totalPaise: 23600,
        entries: [
          { ledgerId: 'led_ok', type: 'Dr', amountPaise: 23600 },
          { ledgerId: 'led_sales', type: 'Cr', amountPaise: 23600 }
        ]
      });
      expect(editBlocked.success).toBe(false);
      expect(editBlocked.error).toMatch(/locked because an e-Invoice IRN/i);

      expect(() =>
        cancelEinvoiceIrn(db, {
          voucherId: 'v_fy26',
          reasonCode: '2',
          reason: 'Wrong item rate',
          cancelledAtIso: '2026-05-12T12:00:00Z'
        })
      ).toThrow(/24 hours.*expired/i);

      const cancelOk = cancelEinvoiceIrn(db, {
        voucherId: 'v_fy26',
        reasonCode: '2',
        reason: 'Wrong item rate',
        cancelledAtIso: '2026-05-10T18:00:00Z'
      });
      expect(cancelOk.success).toBe(true);

      const afterCancel = db.prepare('SELECT is_cancelled, einvoice_status, irn_cancel_reason FROM vouchers WHERE id = ?').get('v_fy26') as any;
      expect(afterCancel.is_cancelled).toBe(1);
      expect(afterCancel.einvoice_status).toBe('CANCELLED');
      expect(afterCancel.irn_cancel_reason).toContain('Wrong item rate');

      const bak = await createCompanyBackup(db, {
        companyFilePath: dbPath,
        destinationDir: path.join(tempDir, 'bak'),
        companyName: 'Demo'
      });
      db.prepare('UPDATE vouchers SET irn_qr_code = NULL, irn_cancel_reason = NULL').run();
      db.close();

      await restoreCompanyBackup(bak.backupFilePath, dbPath);
      db = new Database(dbPath) as unknown as SqliteDatabase;
      const restoredVch = db.prepare('SELECT irn_qr_code, irn_cancel_reason FROM vouchers WHERE id = ?').get('v_fy26') as any;
      expect(restoredVch.irn_qr_code).toBe(signedQr);
      expect(restoredVch.irn_cancel_reason).toContain('Wrong item rate');
    } finally {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    setIsCompanyModalOpen: vi.fn(),
    openTab: vi.fn(),
    refreshData: vi.fn(),
    openVoucherModal: vi.fn()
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

describe('Phase 5B: VoucherDispatchSection IRN Lock & Cancel UI', () => {
  it('renders IRN Lock Banner, Linked Credit Note button, and Cancel IRN controls when IRN is active', () => {
    const form: any = {
      activeType: 'Sales',
      voucherDate: '2026-12-10',
      voucherNumber: 'INV-001',
      editingVoucherId: 'v_locked',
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
      ledgers: [{ id: 'led_p1', name: 'Kiran Enterprises', gstin: '29AAFFC8126N1ZZ', stateCode: '29', city: 'Bengaluru', pinCode: '560003', address: 'No 18' }],
      stockEntries: [],
      vouchers: [
        {
          id: 'v_locked',
          voucherType: 'Sales',
          voucherNumber: 'INV-001',
          date: '2026-12-10',
          irn: 'a'.repeat(64),
          irnAckNo: '112010036563310',
          irnAckDate: '2026-12-10 10:00:00',
          isCancelled: false
        }
      ]
    };

    render(<VoucherDispatchSection form={form} />);
    expect(screen.getByTestId('einvoice-irn-lock-banner')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Issue Linked Credit Note/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Cancel IRN/i })).toBeTruthy();
  });
});
