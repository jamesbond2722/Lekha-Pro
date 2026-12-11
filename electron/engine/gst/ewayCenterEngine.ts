/**
 * LekhaPro: Phase 7A-3 — E-Way Bill Bulk Export, Splitting, History & Status Engine
 * Rule: Strictly <= 300 lines. All writes go through SQLite + `withAudit`.
 * Validates every individual bill AND every bulk JSON file against NIC EWB-01 schema.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { loadGstThresholds } from './applicabilityFacts';
import { loadEwayInputFromDb } from './ewayDbLoader';
import { checkEwayReadiness } from './ewayReadinessChecker';
import { buildEwayPartABill } from './ewayPayloadBuilder';
import { validateEwayBillJson } from './ewayJsonValidator';

export {
  listEwayCenterItems,
  type EwayCenterRow,
  type EwayCenterTab
} from './ewayCenterQueue';

export interface EwayExportHistoryRecord {
  id: string;
  exportedAt: string;
  exportedBy: string;
  fileName: string;
  partIndex: number;
  partTotal: number;
  billCount: number;
  byteSize: number;
  voucherIds: string[];
}

export interface EwayBulkExportFileResult {
  historyId: string;
  fileName: string;
  jsonText: string;
  billCount: number;
  byteSize: number;
  partIndex: number;
  partTotal: number;
  voucherIds: string[];
}

export function splitEwayBillsByLimits(
  entries: Array<{ voucherId: string; bill: Record<string, any> }>,
  limits: { maxBytes: number; maxBills: number }
): Array<Array<{ voucherId: string; bill: Record<string, any> }>> {
  const maxBytes = Math.max(800, Math.round(limits.maxBytes));
  const maxBills = Math.max(1, Math.round(limits.maxBills));
  const chunks: Array<Array<{ voucherId: string; bill: Record<string, any> }>> = [];
  let current: Array<{ voucherId: string; bill: Record<string, any> }> = [];

  for (const item of entries) {
    const candidate = [...current, item];
    const envelope = { version: '1.0.1118', billLists: candidate.map((c) => c.bill) };
    const byteLen = Buffer.byteLength(JSON.stringify(envelope, null, 2), 'utf8');
    if (current.length > 0 && (candidate.length > maxBills || byteLen > maxBytes)) {
      chunks.push(current);
      current = [item];
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export function bulkExportEwayCenter(
  db: SqliteDatabase,
  params: {
    voucherIds: string[];
    companyName?: string;
    performedBy?: string;
    maxBytesOverride?: number;
    maxBillsOverride?: number;
    context?: any;
  }
): { files: EwayBulkExportFileResult[]; exportedCount: number } {
  const uniqueIds = Array.from(new Set((params.voucherIds || []).filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one document to export.');
  }

  const { rows: thRows } = loadGstThresholds(db);
  const thMap: Record<string, number> = {};
  for (const r of thRows) thMap[r.key] = r.valuePaiseOrInt;

  const maxBytes = params.maxBytesOverride ?? thMap.EWAY_BULK_MAX_BYTES ?? 2_000_000;
  const maxBills = params.maxBillsOverride ?? thMap.EWAY_BULK_MAX_BILLS ?? 250;

  const builtEntries: Array<{ voucherId: string; bill: Record<string, any> }> = [];
  for (const vid of uniqueIds) {
    const input = loadEwayInputFromDb(db, vid);
    const readiness = checkEwayReadiness(input);
    if (!readiness.ready) {
      const first = readiness.problems[0];
      throw new Error(`Document ${input.docNo || vid} blocked: ${first.field} — ${first.message}`);
    }
    const bill = buildEwayPartABill(input);
    const singleCheck = validateEwayBillJson({ version: '1.0.1118', billLists: [bill] });
    if (!singleCheck.valid) {
      throw new Error(`Document ${input.docNo || vid} failed EWB-01 schema validation: ${singleCheck.errors[0].message}`);
    }
    builtEntries.push({ voucherId: vid, bill });
  }

  const chunks = splitEwayBillsByLimits(builtEntries, { maxBytes, maxBills });
  const settings = db.prepare('SELECT company_name FROM settings LIMIT 1').get() as { company_name?: string } | undefined;
  const rawCo = (params.companyName || settings?.company_name || 'Company').replace(/[^A-Za-z0-9_-]/g, '_').replace(/_+/g, '_');
  const nowIso = new Date().toISOString();
  const dateStamp = nowIso.slice(0, 10);
  const actor = params.performedBy || params.context?.userId || 'User';
  const batchId = `ewbbatch_${crypto.randomUUID().slice(0, 12)}`;

  const files: EwayBulkExportFileResult[] = [];
  const insHist = db.prepare(`
    INSERT INTO eway_export_history (
      id, exported_at, exported_by, file_name, part_index, part_total,
      bill_count, byte_size, voucher_ids_json, payload_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updVch = db.prepare(`
    UPDATE vouchers
    SET eway_exported_at = ?,
        eway_export_batch_id = ?,
        eway_problem_code = NULL,
        eway_problem_msg = NULL
    WHERE id = ?
  `);

  withAudit<boolean>({
    db,
    entityType: 'eway_bulk_export',
    entityId: batchId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      chunks.forEach((chunk, idx) => {
        const partIndex = idx + 1;
        const partTotal = chunks.length;
        const envelope = { version: '1.0.1118', billLists: chunk.map((c) => c.bill) };
        const bulkCheck = validateEwayBillJson(envelope);
        if (!bulkCheck.valid) {
          throw new Error(`Bulk E-Way JSON part ${partIndex} failed schema validation: ${bulkCheck.errors[0].message}`);
        }
        const jsonText = JSON.stringify(envelope, null, 2);
        const byteSize = Buffer.byteLength(jsonText, 'utf8');
        const partSuffix = partTotal > 1 ? `_part${partIndex}of${partTotal}` : '';
        const fileName = `EWayBill_${rawCo}_${dateStamp}_${chunk.length}bills${partSuffix}.json`;
        const historyId = `ewbhist_${crypto.randomUUID().slice(0, 12)}`;
        const chunkIds = chunk.map((c) => c.voucherId);

        insHist.run(
          historyId, nowIso, actor, fileName, partIndex, partTotal,
          chunk.length, byteSize, JSON.stringify(chunkIds), jsonText
        );
        for (const vid of chunkIds) updVch.run(nowIso, batchId, vid);

        files.push({
          historyId, fileName, jsonText, billCount: chunk.length,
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

export function listEwayExportHistory(db: SqliteDatabase): EwayExportHistoryRecord[] {
  const rows = db
    .prepare('SELECT id, exported_at, exported_by, file_name, part_index, part_total, bill_count, byte_size, voucher_ids_json FROM eway_export_history ORDER BY exported_at DESC')
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    exportedAt: r.exported_at,
    exportedBy: r.exported_by,
    fileName: r.file_name,
    partIndex: r.part_index,
    partTotal: r.part_total,
    billCount: r.bill_count,
    byteSize: r.byte_size,
    voucherIds: JSON.parse(r.voucher_ids_json || '[]')
  }));
}

export function redownloadEwayExport(db: SqliteDatabase, historyId: string, context?: any): { fileName: string; jsonText: string } {
  const row = db.prepare('SELECT id, file_name, payload_json FROM eway_export_history WHERE id = ?').get(historyId) as any;
  if (!row) throw new Error('E-Way Bill export history record not found.');
  withAudit<boolean>({
    db,
    entityType: 'eway_export_redownload',
    entityId: historyId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => true,
    loadAfter: () => ({ fileName: row.file_name }),
    context
  });
  return { fileName: row.file_name, jsonText: row.payload_json };
}

export function markEwayManualGenerated(
  db: SqliteDatabase,
  params: { voucherId: string; ewayBillNo: string; ewayBillDate: string; ewayValidUpto?: string | null; context?: any }
): { ok: boolean } {
  const cleanNo = (params.ewayBillNo || '').trim();
  if (!/^[0-9]{12}$/.test(cleanNo)) {
    throw new Error('E-Way Bill number must be strictly 12 digits.');
  }
  withAudit<boolean>({
    db,
    entityType: 'eway_manual_mark',
    entityId: params.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT eway_bill_no, eway_bill_date, eway_valid_upto, eway_status FROM vouchers WHERE id = ?').get(params.voucherId),
    operation: () => {
      db.prepare(`
        UPDATE vouchers
        SET eway_bill_no = ?, eway_bill_date = ?, eway_valid_upto = ?,
            eway_status = 'ACTIVE', eway_problem_code = NULL, eway_problem_msg = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(cleanNo, params.ewayBillDate || null, params.ewayValidUpto || null, params.voucherId);
      return true;
    },
    loadAfter: () => ({ ewayBillNo: cleanNo, ewayValidUpto: params.ewayValidUpto || null }),
    context: params.context
  });
  return { ok: true };
}

export function markEwayProblemStatus(
  db: SqliteDatabase,
  params: { voucherId: string; problemCode?: string; problemMsg: string; clearToPending?: boolean; context?: any }
): { ok: boolean } {
  withAudit<boolean>({
    db,
    entityType: 'eway_problem_mark',
    entityId: params.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT eway_status, eway_problem_msg FROM vouchers WHERE id = ?').get(params.voucherId),
    operation: () => {
      if (params.clearToPending) {
        db.prepare("UPDATE vouchers SET eway_status = 'PENDING', eway_problem_code = NULL, eway_problem_msg = NULL WHERE id = ?").run(params.voucherId);
      } else {
        db.prepare("UPDATE vouchers SET eway_status = 'PROBLEMS', eway_problem_code = ?, eway_problem_msg = ? WHERE id = ?").run(
          params.problemCode || 'MANUAL_FLAG',
          params.problemMsg.trim() || 'Marked for review',
          params.voucherId
        );
      }
      return true;
    },
    loadAfter: () => db.prepare('SELECT eway_status, eway_problem_msg FROM vouchers WHERE id = ?').get(params.voucherId),
    context: params.context
  });
  return { ok: true };
}
