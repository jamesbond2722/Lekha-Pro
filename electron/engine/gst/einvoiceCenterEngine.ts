/**
 * LekhaPro: Phase 5A — E-Invoice Bulk Export, Limit Splitting, History & Undo Engine
 * Rule: Strictly <= 300 lines. All writes go through SQLite + `withAudit`.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { loadGstThresholds } from './applicabilityFacts';
import { checkEinvoiceReadiness } from './einvoiceReadinessChecker';
import { buildEinvoiceInv01Payload } from './einvoicePayloadBuilder';
import { loadEinvoiceInputFromDb } from './einvoiceDbLoader';
import { validateEinvoiceInv01Json } from './einvoiceJsonValidator';

export {
  listEinvoiceCenterItems,
  type EinvoiceCenterRow,
  type EinvoiceCenterTab
} from './einvoiceCenterQueue';

export interface EinvoiceExportHistoryRecord {
  id: string;
  exportedAt: string;
  exportedBy: string;
  fileName: string;
  partIndex: number;
  partTotal: number;
  invoiceCount: number;
  byteSize: number;
  voucherIds: string[];
}

export interface BulkExportFileResult {
  historyId: string;
  fileName: string;
  jsonText: string;
  invoiceCount: number;
  byteSize: number;
  partIndex: number;
  partTotal: number;
  voucherIds: string[];
}

export function splitPayloadsByPortalLimits(
  entries: Array<{ voucherId: string; payload: Record<string, any> }>,
  limits: { maxBytes: number; maxInvoices: number }
): Array<Array<{ voucherId: string; payload: Record<string, any> }>> {
  const maxBytes = Math.max(500, Math.round(limits.maxBytes));
  const maxInvoices = Math.max(1, Math.round(limits.maxInvoices));
  const chunks: Array<Array<{ voucherId: string; payload: Record<string, any> }>> = [];
  let current: Array<{ voucherId: string; payload: Record<string, any> }> = [];

  for (const item of entries) {
    const candidate = [...current, item];
    const byteLen = Buffer.byteLength(JSON.stringify(candidate.map((c) => c.payload), null, 2), 'utf8');
    if (current.length > 0 && (candidate.length > maxInvoices || byteLen > maxBytes)) {
      chunks.push(current);
      current = [item];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export function bulkExportEinvoiceCenter(
  db: SqliteDatabase,
  params: {
    voucherIds: string[];
    companyName?: string;
    asOfDate?: string;
    performedBy?: string;
    maxBytesOverride?: number;
    maxInvoicesOverride?: number;
    context?: any;
  }
): { files: BulkExportFileResult[]; exportedCount: number } {
  const uniqueIds = Array.from(new Set((params.voucherIds || []).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one invoice to export.');
  }

  const { map: th } = loadGstThresholds(db);
  const maxBytes = params.maxBytesOverride ?? (th as any).EINVOICE_BULK_MAX_BYTES ?? 2_000_000;
  const maxInvoices = params.maxInvoicesOverride ?? (th as any).EINVOICE_BULK_MAX_INVOICES ?? 1000;

  const builtEntries: Array<{ voucherId: string; payload: Record<string, any> }> = [];
  for (const vid of uniqueIds) {
    const input = loadEinvoiceInputFromDb(db, vid, params.asOfDate);
    const readiness = checkEinvoiceReadiness(input);
    if (!readiness.ready) {
      const first = readiness.problems[0];
      throw new Error(`Invoice ${input.docNo || vid} blocked: ${first.field} — ${first.message}`);
    }
    const payload = buildEinvoiceInv01Payload(input);
    const schemaCheck = validateEinvoiceInv01Json(payload);
    if (!schemaCheck.valid) {
      throw new Error(`Invoice ${input.docNo || vid} failed INV-01 v1.1 schema validation: ${schemaCheck.errors[0].message}`);
    }
    builtEntries.push({ voucherId: vid, payload });
  }

  const chunks = splitPayloadsByPortalLimits(builtEntries, { maxBytes, maxInvoices });
  const settings = db.prepare('SELECT company_name FROM settings LIMIT 1').get() as { company_name?: string } | undefined;
  const rawCo = (params.companyName || settings?.company_name || 'Company').replace(/[^A-Za-z0-9_-]/g, '_').replace(/_+/g, '_');
  const nowIso = new Date().toISOString();
  const dateStamp = (params.asOfDate || nowIso.slice(0, 10)).slice(0, 10);
  const actor = params.performedBy || params.context?.userId || 'User';
  const batchId = `ebatch_${crypto.randomUUID().slice(0, 12)}`;

  const files: BulkExportFileResult[] = [];
  const insHist = db.prepare(`
    INSERT INTO einvoice_export_history (
      id, exported_at, exported_by, file_name, part_index, part_total,
      invoice_count, byte_size, voucher_ids_json, payload_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updVch = db.prepare(`
    UPDATE vouchers
    SET einvoice_status = 'WAITING',
        einvoice_exported_at = ?,
        einvoice_export_batch_id = ?,
        einvoice_problem_code = NULL,
        einvoice_problem_msg = NULL
    WHERE id = ?
  `);

  withAudit<boolean>({
    db,
    entityType: 'einvoice_bulk_export',
    entityId: batchId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      chunks.forEach((chunk, idx) => {
        const partIndex = idx + 1;
        const partTotal = chunks.length;
        const jsonText = JSON.stringify(chunk.map((c) => c.payload), null, 2);
        const byteSize = Buffer.byteLength(jsonText, 'utf8');
        const partSuffix = partTotal > 1 ? `_part${partIndex}of${partTotal}` : '';
        const fileName = `eInvoice_${rawCo}_${dateStamp}_${chunk.length}inv${partSuffix}.json`;
        const historyId = `ehist_${crypto.randomUUID().slice(0, 12)}`;
        const chunkIds = chunk.map((c) => c.voucherId);

        insHist.run(
          historyId, nowIso, actor, fileName, partIndex, partTotal,
          chunk.length, byteSize, JSON.stringify(chunkIds), jsonText
        );
        for (const vid of chunkIds) updVch.run(nowIso, batchId, vid);

        files.push({
          historyId, fileName, jsonText, invoiceCount: chunk.length,
          byteSize, partIndex, partTotal, voucherIds: chunkIds
        });
      });
      return true;
    },
    loadAfter: () => ({ batchId, fileCount: files.length, exportedCount: uniqueIds.length }),
    context: params.context
  });

  return { files, exportedCount: uniqueIds.length };
}

export function listEinvoiceExportHistory(db: SqliteDatabase): EinvoiceExportHistoryRecord[] {
  const rows = db.prepare('SELECT id, exported_at, exported_by, file_name, part_index, part_total, invoice_count, byte_size, voucher_ids_json FROM einvoice_export_history ORDER BY exported_at DESC').all() as any[];
  return rows.map((r) => ({
    id: r.id,
    exportedAt: r.exported_at,
    exportedBy: r.exported_by,
    fileName: r.file_name,
    partIndex: r.part_index,
    partTotal: r.part_total,
    invoiceCount: r.invoice_count,
    byteSize: r.byte_size,
    voucherIds: JSON.parse(r.voucher_ids_json || '[]')
  }));
}

export function redownloadEinvoiceExport(db: SqliteDatabase, historyId: string, context?: any): { fileName: string; jsonText: string } {
  const row = db.prepare('SELECT id, file_name, payload_json FROM einvoice_export_history WHERE id = ?').get(historyId) as any;
  if (!row) throw new Error('Export history record not found.');
  withAudit<boolean>({
    db,
    entityType: 'einvoice_export_redownload',
    entityId: historyId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => true,
    loadAfter: () => ({ fileName: row.file_name }),
    context
  });
  return { fileName: row.file_name, jsonText: row.payload_json };
}

export function undoEinvoiceWaitingStatus(db: SqliteDatabase, voucherIds: string[], context?: any): { updatedCount: number } {
  const ids = Array.from(new Set((voucherIds || []).filter(Boolean)));
  if (ids.length === 0) return { updatedCount: 0 };
  let updatedCount = 0;
  withAudit<boolean>({
    db,
    entityType: 'einvoice_status_undo',
    entityId: ids[0],
    action: 'ALTER',
    loadBefore: () => ({ voucherIds: ids }),
    operation: () => {
      const stmt = db.prepare("UPDATE vouchers SET einvoice_status = 'PENDING', einvoice_exported_at = NULL, einvoice_export_batch_id = NULL WHERE id = ? AND einvoice_status = 'WAITING'");
      for (const id of ids) updatedCount += stmt.run(id).changes;
      return true;
    },
    loadAfter: () => ({ updatedCount }),
    context
  });
  return { updatedCount };
}

export function markEinvoiceProblemStatus(
  db: SqliteDatabase,
  params: { voucherId: string; problemCode?: string; problemMsg: string; clearToPending?: boolean; context?: any }
): { ok: boolean } {
  withAudit<boolean>({
    db,
    entityType: 'einvoice_problem_mark',
    entityId: params.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT einvoice_status, einvoice_problem_msg FROM vouchers WHERE id = ?').get(params.voucherId),
    operation: () => {
      if (params.clearToPending) {
        db.prepare("UPDATE vouchers SET einvoice_status = 'PENDING', einvoice_problem_code = NULL, einvoice_problem_msg = NULL WHERE id = ?").run(params.voucherId);
      } else {
        db.prepare("UPDATE vouchers SET einvoice_status = 'PROBLEMS', einvoice_problem_code = ?, einvoice_problem_msg = ? WHERE id = ?").run(
          params.problemCode || 'MANUAL_FLAG',
          params.problemMsg.trim() || 'Marked for review',
          params.voucherId
        );
      }
      return true;
    },
    loadAfter: () => db.prepare('SELECT einvoice_status, einvoice_problem_msg FROM vouchers WHERE id = ?').get(params.voucherId),
    context: params.context
  });
  return { ok: true };
}
