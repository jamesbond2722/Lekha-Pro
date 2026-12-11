/**
 * LekhaPro: Phase 5B — NIC IRP Bulk Result Importer Engine
 * Matches portal rows by (Invoice Number, Date, Document Type), handles partial success,
 * duplicate rows, already-recorded IRNs, mismatched totals, unknown invoices, same invoice
 * number across different financial years, and wrong company GSTIN.
 * Rule: Strictly <= 300 lines. Writes inside single transaction + `withAudit`.
 */

import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { mapNicIrpErrorCode } from './einvoiceErrorCodes';
import { parseEinvoicePortalResultFile, type ParsedPortalResultRow } from './einvoiceResultParser';

export interface PortalImportIssue {
  rowNumber: number;
  docNo: string;
  docDate: string;
  docType: string;
  kind: 'WRONG_COMPANY' | 'DUPLICATE_IN_FILE' | 'IRN_CONFLICT' | 'TOTAL_MISMATCH' | 'UNKNOWN_INVOICE' | 'PORTAL_REJECTED';
  message: string;
}

export interface PortalImportSummary {
  totalRows: number;
  importedDoneCount: number;
  rejectedProblemCount: number;
  alreadyRecordedCount: number;
  duplicateCount: number;
  unknownCount: number;
  wrongCompanyCount: number;
  totalMismatchCount: number;
  issues: PortalImportIssue[];
}

function loadCompanyGstins(db: SqliteDatabase): Set<string> {
  const set = new Set<string>();
  try {
    const s = db.prepare('SELECT gstin FROM settings LIMIT 1').get() as { gstin?: string } | undefined;
    if (s?.gstin?.trim()) set.add(s.gstin.trim().toUpperCase());
  } catch {}
  try {
    const regs = db.prepare('SELECT gstin FROM company_gst_registrations').all() as Array<{ gstin?: string }>;
    for (const r of regs) {
      if (r.gstin?.trim()) set.add(r.gstin.trim().toUpperCase());
    }
  } catch {}
  return set;
}

export function importEinvoicePortalResult(
  db: SqliteDatabase,
  params: {
    content: string;
    fileName?: string;
    isBase64?: boolean;
    context?: any;
  }
): PortalImportSummary {
  const parsedRows: ParsedPortalResultRow[] = parseEinvoicePortalResultFile({
    content: params.content,
    fileName: params.fileName,
    isBase64: params.isBase64
  });

  const companyGstins = loadCompanyGstins(db);
  const summary: PortalImportSummary = {
    totalRows: parsedRows.length,
    importedDoneCount: 0,
    rejectedProblemCount: 0,
    alreadyRecordedCount: 0,
    duplicateCount: 0,
    unknownCount: 0,
    wrongCompanyCount: 0,
    totalMismatchCount: 0,
    issues: []
  };

  const seenKeys = new Set<string>();
  const findVoucherStmt = db.prepare(`
    SELECT id, voucher_number, date, voucher_type, total_paise, irn, einvoice_status
    FROM vouchers
    WHERE LOWER(TRIM(voucher_number)) = LOWER(TRIM(?))
      AND date = ?
      AND voucher_type = ?
      AND is_cancelled = 0
    LIMIT 1
  `);

  const markDoneStmt = db.prepare(`
    UPDATE vouchers
    SET irn = ?,
        irn_ack_no = ?,
        irn_ack_date = ?,
        irn_qr_code = ?,
        einvoice_status = 'DONE',
        einvoice_problem_code = NULL,
        einvoice_problem_msg = NULL,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);

  const markProblemStmt = db.prepare(`
    UPDATE vouchers
    SET einvoice_status = 'PROBLEMS',
        einvoice_problem_code = ?,
        einvoice_problem_msg = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);

  const runTx = db.transaction(() => {
    for (const row of parsedRows) {
      if (row.sellerGstin && companyGstins.size > 0 && !companyGstins.has(row.sellerGstin)) {
        summary.wrongCompanyCount += 1;
        summary.issues.push({
          rowNumber: row.rowNumber,
          docNo: row.docNo,
          docDate: row.docDateIso,
          docType: row.voucherType,
          kind: 'WRONG_COMPANY',
          message: `Wrong company GSTIN: portal result belongs to ${row.sellerGstin}, not active company (${Array.from(companyGstins).join(', ')}).`
        });
        continue;
      }

      const matchKey = `${row.voucherType}::${row.docNo.toLowerCase()}::${row.docDateIso}`;
      if (seenKeys.has(matchKey)) {
        summary.duplicateCount += 1;
        summary.issues.push({
          rowNumber: row.rowNumber,
          docNo: row.docNo,
          docDate: row.docDateIso,
          docType: row.voucherType,
          kind: 'DUPLICATE_IN_FILE',
          message: `Duplicate row in portal result file for ${row.voucherType} #${row.docNo} (${row.docDateIso}).`
        });
        continue;
      }
      seenKeys.add(matchKey);

      const vch = row.docNo && row.docDateIso
        ? (findVoucherStmt.get(row.docNo, row.docDateIso, row.voucherType) as any)
        : undefined;

      if (!vch) {
        summary.unknownCount += 1;
        summary.issues.push({
          rowNumber: row.rowNumber,
          docNo: row.docNo || '(blank)',
          docDate: row.docDateIso || '(blank)',
          docType: row.voucherType,
          kind: 'UNKNOWN_INVOICE',
          message: `No matching ${row.voucherType} #${row.docNo} dated ${row.docDateIso} found in active company.`
        });
        continue;
      }

      if (row.totInvValRupees !== null) {
        const portalPaise = Math.round(row.totInvValRupees * 100);
        const bookPaise = Math.round(vch.total_paise || 0);
        if (Math.abs(portalPaise - bookPaise) > 100) {
          summary.totalMismatchCount += 1;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo,
            docDate: row.docDateIso,
            docType: row.voucherType,
            kind: 'TOTAL_MISMATCH',
            message: `Total mismatch for #${row.docNo}: portal value ₹${row.totInvValRupees.toFixed(2)} vs books ₹${(bookPaise / 100).toFixed(2)}.`
          });
          continue;
        }
      }

      if (row.status === 'SUCCESS') {
        const existingIrn = String(vch.irn || '').trim();
        if (existingIrn) {
          if (existingIrn === row.irn) {
            summary.alreadyRecordedCount += 1;
          } else {
            summary.duplicateCount += 1;
            summary.issues.push({
              rowNumber: row.rowNumber,
              docNo: row.docNo,
              docDate: row.docDateIso,
              docType: row.voucherType,
              kind: 'IRN_CONFLICT',
              message: `Invoice #${row.docNo} already has a different IRN stored (${existingIrn.slice(0, 12)}…).`
            });
          }
          continue;
        }

        markDoneStmt.run(
          row.irn,
          row.ackNo || null,
          row.ackDate || null,
          row.signedQrCode || null,
          vch.id
        );
        summary.importedDoneCount += 1;
      } else {
        const mapped = mapNicIrpErrorCode(row.errorCode, row.errorMessage);
        markProblemStmt.run(mapped.code, mapped.plainFix, vch.id);
        summary.rejectedProblemCount += 1;
        summary.issues.push({
          rowNumber: row.rowNumber,
          docNo: row.docNo,
          docDate: row.docDateIso,
          docType: row.voucherType,
          kind: 'PORTAL_REJECTED',
          message: `#${row.docNo}: ${mapped.plainFix}`
        });
      }
    }
  });

  withAudit<boolean>({
    db,
    entityType: 'einvoice_result_import',
    entityId: params.fileName || 'portal_result',
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      runTx();
      return true;
    },
    loadAfter: () => ({
      fileName: params.fileName || 'portal_result',
      importedDoneCount: summary.importedDoneCount,
      rejectedProblemCount: summary.rejectedProblemCount,
      unknownCount: summary.unknownCount,
      wrongCompanyCount: summary.wrongCompanyCount
    }),
    context: params.context
  });

  if (summary.wrongCompanyCount === parsedRows.length && parsedRows.length > 0) {
    throw new Error(summary.issues[0]?.message || 'Portal result file belongs to a different company GSTIN.');
  }

  return summary;
}
