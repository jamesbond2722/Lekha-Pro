/**
 * LekhaPro: GSTR-2B Import & Automated ITC Reconciliation Engine
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import type { Gstr2bRecord, Gstr2bMatchResult } from './types';

export function normalizeInvoiceNo(invNo: string): string {
  if (!invNo) return '';
  // Strip special chars (/ - _ space) and leading zeroes for fuzzy match
  return invNo.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().replace(/^0+/, '');
}

export function importGstr2bLines(
  db: SqliteDatabase,
  filingPeriod: string,
  lines: Array<{
    gstin: string;
    supplierName?: string;
    invoiceNo: string;
    invoiceDate: string;
    invoiceType?: string;
    invoiceValuePaise: number;
    taxableValuePaise: number;
    igstPaise?: number;
    cgstPaise?: number;
    sgstPaise?: number;
    cessPaise?: number;
  }>
): { importedCount: number } {
  const insertStmt = db.prepare(`
    INSERT INTO gstr2b_reconciliations (
      id, gstin, supplier_name, invoice_no, invoice_date, invoice_type,
      invoice_value_paise, taxable_value_paise, igst_paise, cgst_paise,
      sgst_paise, cess_paise, filing_period, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'in_2b_only', ?)
  `);

  const now = new Date().toISOString();
  let count = 0;

  const tx = db.transaction(() => {
    for (const l of lines) {
      const id = `g2b_${crypto.randomUUID()}`;
      insertStmt.run(
        id,
        l.gstin.trim(),
        l.supplierName || null,
        l.invoiceNo.trim(),
        l.invoiceDate,
        l.invoiceType || 'R',
        Math.round(l.invoiceValuePaise),
        Math.round(l.taxableValuePaise),
        Math.round(l.igstPaise || 0),
        Math.round(l.cgstPaise || 0),
        Math.round(l.sgstPaise || 0),
        Math.round(l.cessPaise || 0),
        filingPeriod,
        now
      );
      count++;
    }
  });

  tx();
  return { importedCount: count };
}

export function reconcileGstr2bWithBooks(
  db: SqliteDatabase,
  filingPeriod: string,
  tolerancePaise: number = 100 // default +/- Rs 1.00 tolerance
): Gstr2bMatchResult {
  // 1. Fetch all 2B lines for this filing period
  const lines2b = db.prepare('SELECT * FROM gstr2b_reconciliations WHERE filing_period = ?')
    .all(filingPeriod) as Gstr2bRecord[];

  // 2. Fetch all Purchase vouchers in company books (including tax heads for mismatch detection)
  const bookVouchers = db.prepare(`
    SELECT
      v.id, v.voucher_number, v.reference_no, v.date, v.total_paise,
      pl.gstin AS supplier_gstin,
      COALESCE(NULLIF(SUM(vgl.taxable_paise), 0), v.subtotal_paise, 0) AS book_taxable_paise,
      COALESCE(NULLIF(SUM(vgl.igst_paise), 0), v.igst_paise, 0) AS book_igst_paise,
      COALESCE(NULLIF(SUM(vgl.cgst_paise), 0), v.cgst_paise, 0) AS book_cgst_paise,
      COALESCE(NULLIF(SUM(vgl.sgst_paise), 0), v.sgst_paise, 0) AS book_sgst_paise,
      COALESCE(NULLIF(SUM(vgl.igst_paise + vgl.cgst_paise + vgl.sgst_paise + vgl.cess_paise), 0),
               (COALESCE(v.igst_paise, 0) + COALESCE(v.cgst_paise, 0) + COALESCE(v.sgst_paise, 0))) AS book_tax_paise
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN voucher_gst_lines vgl ON v.id = vgl.voucher_id
    WHERE v.voucher_type = 'Purchase' AND v.is_cancelled = 0 AND v.is_optional = 0
    GROUP BY v.id
  `).all() as any[];

  let matchedCount = 0;
  let mismatchCount = 0;
  let in2bOnlyCount = 0;
  const matchedVoucherIds = new Set<string>();

  const updateStmt = db.prepare(`
    UPDATE gstr2b_reconciliations SET
      status = ?, matched_voucher_id = ?, tolerance_flag = ?
    WHERE id = ?
  `);

  const tx = db.transaction(() => {
    for (const line of lines2b) {
      const norm2bInv = normalizeInvoiceNo(line.invoice_no);
      const supplierGstin = line.gstin.trim();

      const candidate = bookVouchers.find((bv) => {
        if (matchedVoucherIds.has(bv.id)) return false;
        if (!bv.supplier_gstin || bv.supplier_gstin.trim() !== supplierGstin) return false;
        const normRef = normalizeInvoiceNo(bv.reference_no || bv.voucher_number);
        return normRef === norm2bInv;
      });

      if (candidate) {
        matchedVoucherIds.add(candidate.id);
        const taxableDiff = Math.abs(candidate.book_taxable_paise - line.taxable_value_paise);
        const igstDiff = Math.abs((candidate.book_igst_paise || 0) - (line.igst_paise || 0));
        const cgstDiff = Math.abs((candidate.book_cgst_paise || 0) - (line.cgst_paise || 0));
        const sgstDiff = Math.abs((candidate.book_sgst_paise || 0) - (line.sgst_paise || 0));
        const maxDiff = Math.max(taxableDiff, igstDiff, cgstDiff, sgstDiff);
        const withinTolerance = maxDiff <= tolerancePaise;

        if (withinTolerance) {
          updateStmt.run('matched', candidate.id, maxDiff > 0 ? 1 : 0, line.id);
          matchedCount++;
        } else {
          updateStmt.run('mismatch', candidate.id, 0, line.id);
          mismatchCount++;
        }
      } else {
        updateStmt.run('in_2b_only', null, 0, line.id);
        in2bOnlyCount++;
      }
    }
  });

  tx();

  // Books vouchers with GSTIN that were not in 2B
  const inBooksOnly = bookVouchers.filter((bv) => bv.supplier_gstin && !matchedVoucherIds.has(bv.id));
  const itcAtRiskPaise = inBooksOnly.reduce((sum, bv) => sum + bv.book_tax_paise, 0);

  return {
    total2bLines: lines2b.length,
    matchedCount,
    mismatchCount,
    in2bOnlyCount,
    inBooksOnlyCount: inBooksOnly.length,
    itcAtRiskPaise
  };
}

export function getGstr2bReconciliations(
  db: SqliteDatabase,
  filingPeriod: string,
  status?: string
): Gstr2bRecord[] {
  let sql = 'SELECT * FROM gstr2b_reconciliations WHERE filing_period = ?';
  const params: any[] = [filingPeriod];

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  sql += ' ORDER BY invoice_date DESC, invoice_no ASC';
  return db.prepare(sql).all(...params) as Gstr2bRecord[];
}
