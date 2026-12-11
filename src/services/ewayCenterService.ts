/**
 * LekhaPro: Phase 7A-3 & 7B-1 — Frontend E-Way Bill Center, Import & Part-B Service
 * Rule: Strictly <= 300 lines.
 */

import { getDbBridge } from './dbBridge';
import type {
  EwayBulkExportFileResult,
  EwayCenterRow,
  EwayExportHistoryRecord
} from '../../electron/engine/gst/ewayCenterEngine';
import type { EwayImportSummary } from '../../electron/engine/gst/ewayResultImporter';
import type { EwayPartBHistoryRecord, EwayPartBInput } from '../../electron/engine/gst/ewayPartBEngine';

async function runQuery<T>(name: string, params?: any): Promise<T> {
  const db = getDbBridge();
  if (db?.query) {
    return await db.query(name, params);
  }
  throw new Error('LekhaPro database bridge not available');
}

export const ewayCenterService = {
  async listItems(params?: { fromDate?: string; toDate?: string; asOfIso?: string; includeBelowThreshold?: boolean }) {
    return runQuery<EwayCenterRow[]>('gst:listEwayCenter', params);
  },

  async bulkExport(params: { voucherIds: string[]; companyName?: string }) {
    return runQuery<{ files: EwayBulkExportFileResult[]; exportedCount: number }>('gst:bulkExportEway', params);
  },

  async listExportHistory() {
    return runQuery<EwayExportHistoryRecord[]>('gst:listEwayExportHistory');
  },

  async redownloadExport(historyId: string) {
    return runQuery<{ fileName: string; jsonText: string }>('gst:redownloadEwayExport', { historyId });
  },

  async markGenerated(params: { voucherId: string; ewayBillNo: string; ewayBillDate: string; ewayValidUpto?: string | null }) {
    return runQuery<{ ok: boolean }>('gst:markEwayGenerated', params);
  },

  async markProblem(params: { voucherId: string; problemCode?: string; problemMsg: string; clearToPending?: boolean }) {
    return runQuery<{ ok: boolean }>('gst:markEwayProblem', params);
  },

  async importPortalResult(params: { content: string; fileName?: string; isBase64?: boolean }) {
    return runQuery<EwayImportSummary>('gst:importEwayResult', params);
  },

  async generatePartBUpdate(input: EwayPartBInput) {
    return runQuery<{ updateId: string; fileName: string; json: Record<string, any>; jsonText: string }>('gst:generateEwayPartB', input);
  },

  async listPartBHistory(voucherId?: string) {
    return runQuery<EwayPartBHistoryRecord[]>('gst:listEwayPartBHistory', { voucherId });
  }
};
