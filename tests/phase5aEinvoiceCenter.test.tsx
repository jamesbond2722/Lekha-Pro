// @vitest-environment jsdom
/**
 * LekhaPro: Phase 5A — e-Invoice Center (Bulk Export Splitting, Checker Blocking,
 * Export History, Re-download, Undo Waiting, Migration 052, Backup/Restore & UI) Tests
 */

import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { createCompanyBackup } from '../electron/engine/backup/backupEngine';
import { restoreCompanyBackup } from '../electron/engine/backup/restoreEngine';
import {
  bulkExportEinvoiceCenter,
  listEinvoiceCenterItems,
  listEinvoiceExportHistory,
  markEinvoiceProblemStatus,
  redownloadEinvoiceExport,
  undoEinvoiceWaitingStatus
} from '../electron/engine/gst/einvoiceCenterEngine';

function seedInvoice(db: SqliteDatabase, id: string, docNo: string, partyId: string, totalPaise = 11800) {
  db.prepare(
    `INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, party_ledger_id, subtotal_paise, cgst_paise, sgst_paise, total_paise)
     VALUES (?, 'vtype_sales', 'Sales', ?, '2026-12-10', ?, 10000, 900, 900, ?)`
  ).run(id, docNo, partyId, totalPaise);
  db.prepare(
    `INSERT INTO voucher_gst_lines (id, voucher_id, line_no, hsn, taxable_paise, rate_bp, cgst_paise, sgst_paise, supply_type, created_at)
     VALUES (?, ?, 1, '721420', 10000, 1800, 900, 900, 'B2B', CURRENT_TIMESTAMP)`
  ).run(`gl_${id}`, id);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 5A: e-Invoice Center Engine (Migration 052, Splitting, History, Undo & Backup)', () => {
  it('lists To upload vs Waiting vs Problems, splits bulk export by portal limits, logs history, supports Undo & Backup/Restore', async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p5a_'));
    const dbPath = path.join(tempDir, 'Test5A.lekha');
    let db = new Database(dbPath) as unknown as SqliteDatabase;

    try {
      runMigrations(db, dbPath, path.resolve(__dirname, '../electron/migrations'));
      db.prepare("UPDATE settings SET company_name = ?, gstin = ?, state = 'Karnataka', state_code = '29', city = 'Bengaluru', pincode = '560102', address = 'No 24 HSR Layout' WHERE id = 'current'")
        .run(SAMPLE_IDENTITY.companyName, SAMPLE_IDENTITY.companyGstinKarnataka);
      db.prepare("INSERT INTO company_gst_registrations (id, gstin, legal_name, state_code, is_default, aggregate_turnover_paise, created_at, updated_at) VALUES ('reg_1', ?, ?, '29', 1, 600000000, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
        .run(SAMPLE_IDENTITY.companyGstinKarnataka, SAMPLE_IDENTITY.companyName);

      db.prepare("INSERT INTO ledgers (id, name, group_id, gstin, state, state_code, city, pincode, address) VALUES ('led_ok', 'Kiran Enterprises', 'grp_sundry_debtors', '29AAFFC8126N1ZZ', 'Karnataka', '29', 'Bengaluru', '560003', 'No 18 12th Cross')").run();
      db.prepare("INSERT INTO ledgers (id, name, group_id, gstin, state, state_code, city, pincode, address) VALUES ('led_bad', 'Incomplete Traders', 'grp_sundry_debtors', '29AAFFC8126N1ZZ', 'Karnataka', '29', 'Bengaluru', NULL, 'No 18 12th Cross')").run();

      seedInvoice(db, 'v1', 'INV-001', 'led_ok');
      seedInvoice(db, 'v2', 'INV-002', 'led_ok');
      seedInvoice(db, 'v3', 'INV-003', 'led_ok');
      seedInvoice(db, 'v_bad', 'INV-004', 'led_bad');

      const initial = listEinvoiceCenterItems(db, { asOfDate: '2026-12-11' });
      expect(initial.length).toBe(4);
      expect(initial.find((r) => r.voucherId === 'v1')?.readiness.ready).toBe(true);
      expect(initial.find((r) => r.voucherId === 'v_bad')?.readiness.ready).toBe(false);

      expect(() =>
        bulkExportEinvoiceCenter(db, { voucherIds: ['v1', 'v_bad'], asOfDate: '2026-12-11' })
      ).toThrow(/INV-004 blocked/i);

      const expRes = bulkExportEinvoiceCenter(db, {
        voucherIds: ['v1', 'v2', 'v3'],
        asOfDate: '2026-12-11',
        maxInvoicesOverride: 2
      });
      expect(expRes.exportedCount).toBe(3);
      expect(expRes.files.length).toBe(2);
      expect(expRes.files[0].fileName).toContain('_2inv_part1of2.json');
      expect(expRes.files[1].fileName).toContain('_1inv_part2of2.json');

      const afterExport = listEinvoiceCenterItems(db, { asOfDate: '2026-12-11' });
      expect(afterExport.filter((r) => r.tab === 'waiting').length).toBe(3);

      const hist = listEinvoiceExportHistory(db);
      expect(hist.length).toBe(2);
      const redownloaded = redownloadEinvoiceExport(db, hist[0].id);
      expect(JSON.parse(redownloaded.jsonText).length).toBeGreaterThan(0);

      const bak = await createCompanyBackup(db, {
        companyFilePath: dbPath,
        destinationDir: path.join(tempDir, 'bak'),
        companyName: 'Demo'
      });
      db.prepare('DELETE FROM einvoice_export_history').run();
      db.close();

      await restoreCompanyBackup(bak.backupFilePath, dbPath);
      db = new Database(dbPath) as unknown as SqliteDatabase;
      expect(listEinvoiceExportHistory(db).length).toBe(2);

      const undoRes = undoEinvoiceWaitingStatus(db, ['v3']);
      expect(undoRes.updatedCount).toBe(1);
      markEinvoiceProblemStatus(db, { voucherId: 'v2', problemMsg: 'Portal duplicate check' });

      const finalRows = listEinvoiceCenterItems(db, { asOfDate: '2026-12-11' });
      expect(finalRows.find((r) => r.voucherId === 'v3')?.tab).toBe('to_upload');
      expect(finalRows.find((r) => r.voucherId === 'v2')?.tab).toBe('problems');
      expect(finalRows.find((r) => r.voucherId === 'v1')?.tab).toBe('waiting');
    } finally {
      try { db.close(); } catch {}
      if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { name: SAMPLE_IDENTITY.companyName, gstin: SAMPLE_IDENTITY.companyGstinKarnataka },
    currentDate: '2026-12-11',
    ledgers: [],
    vouchers: [],
    openVoucherModal: vi.fn(),
    setIsCompanyModalOpen: vi.fn(),
    openTab: vi.fn(),
    refreshData: vi.fn()
  })
}));

import { gstService } from '../src/services/gstService';
import { EinvoiceCenterView } from '../src/components/gst/EinvoiceCenterView';

describe('Phase 5A: EinvoiceCenterView Screen & Tabs', () => {
  it('renders all 4 workflow tabs with real rows and clear empty states', async () => {
    vi.spyOn(gstService, 'listEinvoiceCenter').mockResolvedValue([
      {
        voucherId: 'v1',
        date: '2026-12-10',
        voucherType: 'Sales',
        voucherNumber: 'INV-001',
        partyLedgerId: 'led_ok',
        partyName: 'Kiran Enterprises',
        partyGstin: '29AAFFC8126N1ZZ',
        totalPaise: 11800,
        tab: 'to_upload',
        readiness: { ready: true, problems: [] },
        daysLeftToReport: 29,
        irn: null,
        irnAckNo: null,
        problemCode: null,
        problemMsg: null,
        exportedAt: null,
        exportBatchId: null
      }
    ]);
    vi.spyOn(gstService, 'listEinvoiceExportHistory').mockResolvedValue([]);

    render(<EinvoiceCenterView />);
    await waitFor(() => expect(screen.getByText('INV-001')).toBeTruthy());
    expect(screen.getByText('29d')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Done \(0\)/i }));
    expect(screen.getByText(/No IRN-confirmed invoices yet/i)).toBeTruthy();
  });
});
