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
  ledgerId?: string;
  itemId?: string;
  entityName?: string;
  suggestedRateBp?: number;
  repairable?: boolean;
}

function inferTaxRateBpFromName(name: string): number | undefined {
  const m = name.match(/@\s*(\d+(?:\.\d+)?)\s*%?/);
  if (!m) return undefined;
  const pct = Number(m[1]);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 28) return undefined;
  return Math.round(pct * 100);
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
      details: `Stock item "${it.name}" does not have an HSN/SAC code configured.`,
      itemId: it.id,
      entityName: it.name
    });
  }

  // 2. Check for Ledgers marked as tax ledgers without rate_bp
  const ledgersWithoutRate = db.prepare(`
    SELECT id, name FROM ledgers
    WHERE is_tax_ledger = 1 AND (rate_bp IS NULL OR rate_bp = 0)
  `).all() as any[];

  for (const l of ledgersWithoutRate) {
    if (/^(gst\s*(paid|payable|receivable|electronic|cash|credit\s*ledger)|electronic\s*(credit|cash)|tds\s*(paid|payable|receivable))/i.test((l.name || '').trim())) {
      continue;
    }
    issues.push({
      checkId: 'TAX_LEDGER_ZERO_RATE',
      severity: 'INFO',
      title: 'Tax Ledger without Defined Rate',
      details: `Tax ledger "${l.name}" has 0% or undefined tax rate.`,
      ledgerId: l.id,
      entityName: l.name,
      suggestedRateBp: inferTaxRateBpFromName(l.name || '')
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

  // 5. GST Return Lines vs Accounting Tax Columns Mismatch (e.g. Nil lines while CGST/SGST posted)
  const lineTaxMismatches = db.prepare(`
    SELECT v.id, v.voucher_number, v.voucher_type,
           (COALESCE(v.cgst_paise, 0) + COALESCE(v.sgst_paise, 0) + COALESCE(v.igst_paise, 0)) AS hdr_tax,
           COALESCE((SELECT SUM(cgst_paise + sgst_paise + igst_paise) FROM voucher_gst_lines WHERE voucher_id = v.id), 0) AS lines_tax
    FROM vouchers v
    WHERE v.voucher_type IN ('Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Sales Return', 'Purchase Return')
      AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
      AND ABS((COALESCE(v.cgst_paise, 0) + COALESCE(v.sgst_paise, 0) + COALESCE(v.igst_paise, 0)) -
              COALESCE((SELECT SUM(cgst_paise + sgst_paise + igst_paise) FROM voucher_gst_lines WHERE voucher_id = v.id), 0)) > 5
  `).all(options.fromDate, options.toDate) as any[];

  for (const tm of lineTaxMismatches) {
    issues.push({
      checkId: 'GST_LINES_TAX_MISMATCH',
      severity: 'ERROR',
      title: 'GST Tax Classification Mismatch',
      details: `${tm.voucher_type} #${tm.voucher_number} has Rs ${((tm.hdr_tax || 0) / 100).toFixed(2)} voucher GST but Rs ${((tm.lines_tax || 0) / 100).toFixed(2)} on GST return lines. Click Fix Tax Classification Mismatches to rebuild.`,
      voucherId: tm.id,
      repairable: true
    });
  }

  // 6. Active taxable items/vouchers still mapped to fallback HSN '9999'
  const fallbackHsnItems = db.prepare(`
    SELECT DISTINCT v.id, v.voucher_number, v.voucher_type
    FROM vouchers v
    JOIN stock_movements sm ON sm.voucher_id = v.id
    LEFT JOIN stock_items si ON sm.item_id = si.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return')
      AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
      AND (v.cgst_paise + v.sgst_paise + v.igst_paise) > 0
      AND COALESCE(NULLIF(TRIM(si.hsn_code), ''), '9999') = '9999'
  `).all(options.fromDate, options.toDate) as any[];

  for (const fb of fallbackHsnItems) {
    issues.push({
      checkId: 'FALLBACK_HSN_9999',
      severity: 'WARNING',
      title: 'Fallback HSN 9999 on Taxable Supply',
      details: `${fb.voucher_type} #${fb.voucher_number} uses placeholder HSN "9999". Assign real HSN codes on items for GSTR-1 Table 12.`,
      voucherId: fb.id
    });
  }

  return issues;
}
