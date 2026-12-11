/**
 * LekhaPro: Phase 7B-1 — NIC E-Way Bill Portal Result Importer Engine
 * Matches rows by (docNo, docDate), stores eway_bill_no, eway_bill_date & eway_valid_upto,
 * handles partial success, duplicates, wrong company GSTIN, and portal errors.
 * Rule: Strictly <= 300 lines. Single transaction + `withAudit`.
 */

import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { mapNicEwayErrorCode } from './ewayErrorCodes';
import { parseEwayPortalResultFile, type ParsedEwayResultRow } from './ewayResultParser';

export interface EwayImportIssue {
  rowNumber: number;
  docNo: string;
  docDate: string;
  kind: 'WRONG_COMPANY' | 'DUPLICATE_IN_FILE' | 'EWB_CONFLICT' | 'UNKNOWN_DOCUMENT' | 'PORTAL_REJECTED';
  message: string;
}

export interface EwayImportSummary {
  totalRows: number;
  importedActiveCount: number;
  rejectedProblemCount: number;
  alreadyRecordedCount: number;
  duplicateCount: number;
  unknownCount: number;
  wrongCompanyCount: number;
  issues: EwayImportIssue[];
}

function loadCompanyGstins(db: SqliteDatabase): Set<string> {
  const set = new Set<string>();
  try {
    const s = db.prepare('SELECT gstin FROM settings LIMIT 1').get() as { gstin?: string } | undefined;
    if (s?.gstin?.trim()) set.add(s.gstin.trim().toUpperCase());
  } catch {}
  try {
    const regs = db.prepare('SELECT gstin FROM company_gst_registrations').all() as Array<{ gstin?: string }>;
    for (const r of regs) if (r.gstin?.trim()) set.add(r.gstin.trim().toUpperCase());
  } catch {}
  return set;
}

export function importEwayPortalResult(
  db: SqliteDatabase,
  params: { content: string; fileName?: string; isBase64?: boolean; context?: any }
): EwayImportSummary {
  const rows: ParsedEwayResultRow[] = parseEwayPortalResultFile({
    content: params.content,
    fileName: params.fileName,
    isBase64: params.isBase64
  });

  const companyGstins = loadCompanyGstins(db);
  const summary: EwayImportSummary = {
    totalRows: rows.length,
    importedActiveCount: 0,
    rejectedProblemCount: 0,
    alreadyRecordedCount: 0,
    duplicateCount: 0,
    unknownCount: 0,
    wrongCompanyCount: 0,
    issues: []
  };

  const seenKeys = new Set<string>();
  const findVoucherStmt = db.prepare(`
    SELECT id, voucher_number, date, eway_bill_no, is_cancelled
    FROM vouchers
    WHERE UPPER(TRIM(voucher_number)) = UPPER(TRIM(?))
      AND date = ?
      AND is_cancelled = 0
    LIMIT 1
  `);
  const updSuccess = db.prepare(`
    UPDATE vouchers
    SET eway_bill_no = ?, eway_bill_date = ?, eway_valid_upto = ?,
        eway_status = 'ACTIVE', eway_problem_code = NULL, eway_problem_msg = NULL,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  const updProblem = db.prepare(`
    UPDATE vouchers
    SET eway_status = 'PROBLEMS', eway_problem_code = ?, eway_problem_msg = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);

  withAudit<boolean>({
    db,
    entityType: 'eway_result_import',
    entityId: params.fileName || 'eway_result',
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      for (const row of rows) {
        if (row.userGstin && companyGstins.size > 0 && !companyGstins.has(row.userGstin)) {
          summary.wrongCompanyCount++;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo,
            docDate: row.docDateIso,
            kind: 'WRONG_COMPANY',
            message: `Row GSTIN (${row.userGstin}) does not belong to this company.`
          });
          continue;
        }

        const key = `${row.docNo.toUpperCase()}|${row.docDateIso}`;
        if (row.docNo && seenKeys.has(key)) {
          summary.duplicateCount++;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo,
            docDate: row.docDateIso,
            kind: 'DUPLICATE_IN_FILE',
            message: `Duplicate row for document ${row.docNo} (${row.docDateIso}) in the same result file; skipped.`
          });
          continue;
        }
        if (row.docNo) seenKeys.add(key);

        if (!row.docNo || !row.docDateIso) {
          summary.unknownCount++;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo || '(blank)',
            docDate: row.docDateIso || '(blank)',
            kind: 'UNKNOWN_DOCUMENT',
            message: 'Missing document number or document date; cannot match a voucher.'
          });
          continue;
        }

        const voucher = findVoucherStmt.get(row.docNo, row.docDateIso) as any;
        if (!voucher) {
          summary.unknownCount++;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo,
            docDate: row.docDateIso,
            kind: 'UNKNOWN_DOCUMENT',
            message: `No active voucher found matching ${row.docNo} dated ${row.docDateIso}.`
          });
          continue;
        }

        if (row.status === 'SUCCESS') {
          const existingNo = String(voucher.eway_bill_no || '').trim();
          if (existingNo && existingNo === row.ewayBillNo) {
            summary.alreadyRecordedCount++;
            continue;
          }
          if (existingNo && existingNo !== row.ewayBillNo) {
            summary.issues.push({
              rowNumber: row.rowNumber,
              docNo: row.docNo,
              docDate: row.docDateIso,
              kind: 'EWB_CONFLICT',
              message: `Voucher already has E-Way Bill ${existingNo}; skipped conflicting ${row.ewayBillNo}.`
            });
            continue;
          }
          updSuccess.run(row.ewayBillNo, row.ewayBillDate || row.docDateIso, row.validUpto || null, voucher.id);
          summary.importedActiveCount++;
        } else {
          const friendlyMsg = mapNicEwayErrorCode(row.errorCode, row.errorMessage);
          updProblem.run(row.errorCode || 'PORTAL_ERR', friendlyMsg, voucher.id);
          summary.rejectedProblemCount++;
          summary.issues.push({
            rowNumber: row.rowNumber,
            docNo: row.docNo,
            docDate: row.docDateIso,
            kind: 'PORTAL_REJECTED',
            message: friendlyMsg
          });
        }
      }
      return true;
    },
    loadAfter: () => ({
      totalRows: summary.totalRows,
      importedActiveCount: summary.importedActiveCount,
      rejectedProblemCount: summary.rejectedProblemCount
    }),
    context: params.context
  });

  return summary;
}
