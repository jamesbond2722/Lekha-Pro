/**
 * LekhaPro: GST Diagnostic & Health Check Engine
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';

export interface GstHealthIssue {
  checkId: string;
  severity: 'WARNING' | 'ERROR' | 'INFO';
  title: string;
  details: string;
  voucherId?: string;
}

export function runGstHealthChecks(
  db: SqliteDatabase,
  options: { fromDate: string; toDate: string }
): GstHealthIssue[] {
  const issues: GstHealthIssue[] = [];

  // 1. Check for Active items missing HSN code
  const itemsWithoutHsn = db.prepare(`
    SELECT id, name FROM stock_items
    WHERE is_active = 1 AND (hsn_code IS NULL OR TRIM(hsn_code) = '')
  `).all() as any[];

  for (const it of itemsWithoutHsn) {
    issues.push({
      checkId: 'MISSING_HSN',
      severity: 'WARNING',
      title: 'Missing HSN Code',
      details: `Stock item "${it.name}" does not have an HSN/SAC code configured.`
    });
  }

  // 2. Check for Ledgers marked as tax ledgers without rate_bp
  const ledgersWithoutRate = db.prepare(`
    SELECT id, name FROM ledgers
    WHERE is_tax_ledger = 1 AND (rate_bp IS NULL OR rate_bp = 0)
  `).all() as any[];

  for (const l of ledgersWithoutRate) {
    issues.push({
      checkId: 'TAX_LEDGER_ZERO_RATE',
      severity: 'INFO',
      title: 'Tax Ledger without Defined Rate',
      details: `Tax ledger "${l.name}" has 0% or undefined tax rate.`
    });
  }

  // 3. Check for Inter-state vs Intra-state tax mismatch on vouchers
  // If is_interstate = 1, cgst_paise or sgst_paise should be 0.
  // If is_interstate = 0, igst_paise should be 0.
  const taxMismatches = db.prepare(`
    SELECT id, voucher_number, date, is_interstate, cgst_paise, sgst_paise, igst_paise
    FROM vouchers
    WHERE date >= ? AND date <= ? AND is_cancelled = 0 AND is_optional = 0
      AND (
        (is_interstate = 1 AND (cgst_paise > 0 OR sgst_paise > 0)) OR
        (is_interstate = 0 AND igst_paise > 0)
      )
  `).all(options.fromDate, options.toDate) as any[];

  for (const vm of taxMismatches) {
    const expected = vm.is_interstate ? 'IGST only' : 'CGST and SGST only';
    issues.push({
      checkId: 'INTERSTATE_TAX_MISMATCH',
      severity: 'ERROR',
      title: 'Inter-State / Intra-State Tax Type Mismatch',
      details: `Voucher ${vm.voucher_number} marked is_interstate=${vm.is_interstate} has conflicting tax columns. Expected ${expected}.`,
      voucherId: vm.id
    });
  }

  // 4. Missing GSTIN on B2B Sales (party ledger marked with B2B or credit limit but blank GSTIN)
  const b2bMissingGstin = db.prepare(`
    SELECT v.id, v.voucher_number, pl.name AS party_name
    FROM vouchers v
    JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.voucher_type = 'Sales' AND v.date >= ? AND v.date <= ?
      AND v.total_paise > 50000000 -- > Rs 5 Lakhs
      AND (pl.gstin IS NULL OR TRIM(pl.gstin) = '')
  `).all(options.fromDate, options.toDate) as any[];

  for (const m of b2bMissingGstin) {
    issues.push({
      checkId: 'LARGE_SALE_UNREGISTERED',
      severity: 'WARNING',
      title: 'High-Value Sale to Unregistered Party',
      details: `Voucher ${m.voucher_number} to "${m.party_name}" exceeds Rs 5,00,000 without GSTIN. Verify B2C compliance.`,
      voucherId: m.id
    });
  }

  return issues;
}
