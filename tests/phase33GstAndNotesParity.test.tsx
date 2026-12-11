// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Database from 'better-sqlite3';
import * as path from 'path';
import type { SqliteDatabase } from '../electron/db/types';
import { runMigrations } from '../electron/db/migrationRunner';
import { postVoucher } from '../electron/engine/postVoucher';
import { generateGstr1Summary } from '../electron/engine/gst/gstr1Engine';
import { generateGstr3bSummary } from '../electron/engine/gst/gstr3bEngine';
import { runGstHealthChecks } from '../electron/engine/gst/gstHealthCheckEngine';
import { repairVoucherGstMismatches } from '../electron/engine/gst/voucherGstAttribution';
import { getGstAuditComparison } from '../electron/engine/gst/gstReconciliationEngine';
import { generateGstSummaryReport } from '../electron/engine/reports/gstSummaryReport';
import { executeGstDomainQuery } from '../electron/db/queries/gstDomainRouter';
import { detectRevenueLedgerId } from '../src/components/vouchers/voucherImportedTaxHelper';
import { GstHealthCheckSection } from '../src/components/gst/GstHealthCheckSection';

function seedCompany(db: SqliteDatabase) {
  db.prepare(`
    INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from)
    VALUES ('current', 'M.S.AGENCIES', '29AABCM1234F1Z5', 'Karnataka', '29', '2025-04-01', '2026-03-31', '2025-04-01')
  `).run();
  db.prepare(`
    INSERT INTO account_groups (id, name, nature) VALUES
      ('grp_debtors', 'Sundry Debtors', 'Asset'),
      ('grp_creditors', 'Sundry Creditors', 'Liability'),
      ('grp_sales_accounts', 'Sales Accounts', 'Income'),
      ('grp_purchase_accounts', 'Purchase Accounts', 'Expense'),
      ('grp_duties', 'Duties & Taxes', 'Liability'),
      ('grp_ind_exp', 'Indirect Expenses', 'Expense')
  `).run();
  db.prepare(`
    INSERT INTO ledgers (id, name, group_id, gstin, state_code, is_tax_ledger) VALUES
      ('l_cust', 'Dr Sanjay', 'grp_debtors', NULL, '29', 0),
      ('l_b2b', 'Metro Builders', 'grp_debtors', '29AABCM9999K1Z1', '29', 0),
      ('l_supp', 'Supreme Pipes Supplier', 'grp_creditors', '27AABCS1111K1Z8', '27', 0),
      ('l_sales18', 'GST STATE SAIES @18%', 'grp_sales_accounts', NULL, NULL, 0),
      ('l_pur18', 'IGST Purchase @18%', 'grp_purchase_accounts', NULL, NULL, 0),
      ('l_cgst', 'CGST @9%', 'grp_duties', NULL, NULL, 1),
      ('l_sgst', 'SGST@9%', 'grp_duties', NULL, NULL, 1),
      ('l_igst', 'IGST @18%', 'grp_duties', NULL, NULL, 1),
      ('l_ro', 'Round Off', 'grp_ind_exp', NULL, NULL, 0)
  `).run();
  db.prepare(`INSERT INTO units (id, name, symbol, decimal_places) VALUES ('u_pcs', 'Pieces', 'PCS', 0)`).run();
  db.prepare(`
    INSERT INTO stock_items (id, name, unit_id, hsn_code, gst_rate_percent) VALUES
      ('i_gum', 'Cpvc Gum 100ml', 'u_pcs', '35061000', 0),
      ('i_pipe', '1inch Wt Pipe S.D.', 'u_pcs', '39172310', 0),
      ('i_fallback', 'Misc Clamp', 'u_pcs', '9999', 0)
  `).run();
}

describe('Phase 33: GST Return Attribution, Tax Mismatch Repair & Credit/Debit Note Parity', () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = new Database(':memory:') as unknown as SqliteDatabase;
    runMigrations(db, ':memory:', path.resolve(__dirname, '../electron/migrations'));
    seedCompany(db);
  });

  afterEach(() => {
    cleanup();
    db.close();
  });

  it('attributes voucher-level GST onto 0% item lines at post time for GSTR-1, GSTR-3B & GST Summary', () => {
    const res = postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: '1601',
      date: '2026-03-31',
      partyLedgerId: 'l_cust',
      isInterState: false,
      subtotalPaise: 1314500,
      cgstPaise: 118305,
      sgstPaise: 118305,
      roundOffPaise: -10,
      totalPaise: 1551100,
      entries: [
        { ledgerId: 'l_cust', type: 'Dr', amountPaise: 1551100 },
        { ledgerId: 'l_ro', type: 'Dr', amountPaise: 10 },
        { ledgerId: 'l_sales18', type: 'Cr', amountPaise: 1314500 },
        { ledgerId: 'l_cgst', type: 'Cr', amountPaise: 118305 },
        { ledgerId: 'l_sgst', type: 'Cr', amountPaise: 118305 }
      ],
      stockMovements: [
        { itemId: 'i_gum', movementType: 'OUT', qtyMilli: 5000, ratePaise: 15500, amountPaise: 77500, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 77500 },
        { itemId: 'i_pipe', movementType: 'OUT', qtyMilli: 100000, ratePaise: 12370, amountPaise: 1237000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 1237000 }
      ]
    });
    expect(res.success).toBe(true);

    const gstr1 = generateGstr1Summary(db, { filingPeriod: '032026', fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(gstr1.nil.nil_amt_paise).toBe(0);
    expect(gstr1.b2cs).toHaveLength(1);
    expect(gstr1.b2cs[0].rate_bp).toBe(1800);
    expect(gstr1.b2cs[0].txval_paise).toBe(1314500);
    expect(gstr1.b2cs[0].camt_paise).toBe(118305);
    expect(gstr1.b2cs[0].samt_paise).toBe(118305);

    const gstr3b = generateGstr3bSummary(db, { period: '032026', fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(gstr3b.table31.other_outward_nil_exempt.txval_paise).toBe(0);
    expect(gstr3b.table31.outward_taxable.txval_paise).toBe(1314500);
    expect(gstr3b.table31.outward_taxable.camt_paise).toBe(118305);
    expect(gstr3b.table31.outward_taxable.samt_paise).toBe(118305);

    const gstReport = generateGstSummaryReport(db, { fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(gstReport.outwardTaxablePaise).toBe(1314500);
    expect(gstReport.outwardTotalTaxPaise).toBe(236610);
    expect(gstReport.hsnSummary.every((h) => h.gstRatePercent === 18)).toBe(true);
  });

  it('still recovers legacy NIL voucher_gst_lines in GSTR-1/3B, flags mismatch in Health Check, and repairs DB cleanly', () => {
    const res = postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: '1602',
      date: '2026-03-31',
      partyLedgerId: 'l_cust',
      isInterState: false,
      subtotalPaise: 100000,
      cgstPaise: 9000,
      sgstPaise: 9000,
      totalPaise: 118000,
      entries: [
        { ledgerId: 'l_cust', type: 'Dr', amountPaise: 118000 },
        { ledgerId: 'l_sales18', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'l_cgst', type: 'Cr', amountPaise: 9000 },
        { ledgerId: 'l_sgst', type: 'Cr', amountPaise: 9000 }
      ],
      stockMovements: [
        { itemId: 'i_fallback', movementType: 'OUT', qtyMilli: 1000, ratePaise: 100000, amountPaise: 100000, gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 100000 }
      ]
    });
    expect(res.success).toBe(true);

    // Simulate pre-Phase-33 buggy state in existing DB
    db.prepare(`UPDATE voucher_gst_lines SET rate_bp = 0, cgst_paise = 0, sgst_paise = 0, igst_paise = 0, supply_type = 'NIL' WHERE voucher_id = ?`).run(res.voucherId);

    // Even before clicking Repair, GSTR-1 and GSTR-3B read accurate taxable & tax!
    const gstr1Before = generateGstr1Summary(db, { filingPeriod: '032026', fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(gstr1Before.b2cs[0].camt_paise).toBe(9000);
    const gstr3bBefore = generateGstr3bSummary(db, { period: '032026', fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(gstr3bBefore.table31.outward_taxable.camt_paise).toBe(9000);

    // Health check detects both GST_LINES_TAX_MISMATCH (repairable) and FALLBACK_HSN_9999
    const issuesBefore = runGstHealthChecks(db, { fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(issuesBefore.some((i) => i.checkId === 'GST_LINES_TAX_MISMATCH' && i.repairable)).toBe(true);
    expect(issuesBefore.some((i) => i.checkId === 'FALLBACK_HSN_9999')).toBe(true);

    const sysHealth = executeGstDomainQuery(db, 'gst:healthCheck', {});
    expect(sysHealth.errorCount).toBeGreaterThan(0);

    // 1-click Repair fixes voucher_gst_lines cleanly
    const rep = repairVoucherGstMismatches(db, { fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(rep.repairedCount).toBe(1);

    const issuesAfter = runGstHealthChecks(db, { fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(issuesAfter.some((i) => i.checkId === 'GST_LINES_TAX_MISMATCH')).toBe(false);
  });

  it('reconciles Credit Notes, Sales Returns, and Supplier Debit Notes consistently across GSTR-1, GSTR-3B & Books', () => {
    postVoucher(db, {
      voucherType: 'Sales',
      voucherNumber: 'S-1',
      date: '2026-03-10',
      partyLedgerId: 'l_b2b',
      isInterState: false,
      subtotalPaise: 500000,
      cgstPaise: 45000,
      sgstPaise: 45000,
      totalPaise: 590000,
      entries: [
        { ledgerId: 'l_b2b', type: 'Dr', amountPaise: 590000 },
        { ledgerId: 'l_sales18', type: 'Cr', amountPaise: 500000 },
        { ledgerId: 'l_cgst', type: 'Cr', amountPaise: 45000 },
        { ledgerId: 'l_sgst', type: 'Cr', amountPaise: 45000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Credit Note',
      voucherNumber: 'CN-1',
      date: '2026-03-15',
      partyLedgerId: 'l_b2b',
      isInterState: false,
      subtotalPaise: 100000,
      cgstPaise: 9000,
      sgstPaise: 9000,
      totalPaise: 118000,
      entries: [
        { ledgerId: 'l_sales18', type: 'Dr', amountPaise: 100000 },
        { ledgerId: 'l_cgst', type: 'Dr', amountPaise: 9000 },
        { ledgerId: 'l_sgst', type: 'Dr', amountPaise: 9000 },
        { ledgerId: 'l_b2b', type: 'Cr', amountPaise: 118000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Purchase',
      voucherNumber: 'P-1',
      date: '2026-03-12',
      partyLedgerId: 'l_supp',
      isInterState: true,
      subtotalPaise: 400000,
      igstPaise: 72000,
      totalPaise: 472000,
      entries: [
        { ledgerId: 'l_pur18', type: 'Dr', amountPaise: 400000 },
        { ledgerId: 'l_igst', type: 'Dr', amountPaise: 72000 },
        { ledgerId: 'l_supp', type: 'Cr', amountPaise: 472000 }
      ]
    });
    postVoucher(db, {
      voucherType: 'Debit Note',
      voucherNumber: 'DN-1',
      date: '2026-03-20',
      partyLedgerId: 'l_supp',
      isInterState: true,
      subtotalPaise: 100000,
      igstPaise: 18000,
      totalPaise: 118000,
      entries: [
        { ledgerId: 'l_supp', type: 'Dr', amountPaise: 118000 },
        { ledgerId: 'l_pur18', type: 'Cr', amountPaise: 100000 },
        { ledgerId: 'l_igst', type: 'Cr', amountPaise: 18000 }
      ]
    });

    const cmp = getGstAuditComparison(db, { filingPeriod: '032026', fromDate: '2026-03-01', toDate: '2026-03-31' });
    expect(cmp.outward.booksTaxablePaise).toBe(400000);
    expect(cmp.outward.booksTaxPaise).toBe(72000);
    expect(cmp.outward.outwardDiffPaise).toBe(0);
    expect(cmp.inward.booksItcPaise).toBe(54000);
    expect(cmp.inward.gstr3bNetItcPaise).toBe(54000);
    expect(cmp.inward.booksItcPaise - cmp.inward.gstr3bNetItcPaise).toBe(0);

    const groups: any[] = [
      { id: 'grp_sales_accounts', name: 'Sales Accounts', nature: 'Income' },
      { id: 'grp_purchase_accounts', name: 'Purchase Accounts', nature: 'Expense' }
    ];
    const ledgers: any[] = [
      { id: 'l_ret_s', name: 'Sales Returns', groupId: 'grp_sales_accounts', groupName: 'Sales Accounts' },
      { id: 'l_ret_p', name: 'Purchase Returns', groupId: 'grp_purchase_accounts', groupName: 'Purchase Accounts' }
    ];
    expect(
      detectRevenueLedgerId('Credit Note', [{ id: '1', ledgerId: 'l_ret_s', ledgerName: 'Sales Returns', type: 'Dr', amountPaise: 100 }], 'l_b2b', ledgers, groups)
    ).toBe('l_ret_s');
    expect(
      detectRevenueLedgerId('Debit Note', [{ id: '1', ledgerId: 'l_ret_p', ledgerName: 'Purchase Returns', type: 'Cr', amountPaise: 100 }], 'l_supp', ledgers, groups)
    ).toBe('l_ret_p');
  });

  it('renders 1-click Fix Tax Classification Mismatches button in GstHealthCheckSection when repairable issue exists', () => {
    const onRepair = vi.fn();
    render(
      <GstHealthCheckSection
        issues={[{ checkId: 'GST_LINES_TAX_MISMATCH', repairable: true, severity: 'ERROR', title: 'GST Tax Classification Mismatch', description: 'Mismatch', count: 1 }]}
        reconciliationStatus={{ matchedCount: 0, unmatchedCount: 0, differencePaise: 0 }}
        onRepairGstLines={onRepair}
      />
    );
    const btn = screen.getByRole('button', { name: /Fix Tax Classification Mismatches/i });
    fireEvent.click(btn);
    expect(onRepair).toHaveBeenCalledTimes(1);
  });
});
