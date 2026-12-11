/**
 * LekhaPro: Phase 7B-1 — E-Way Bill Domain Query Handlers
 * Keeps `gstDomainRouter.ts` strictly under 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  checkVoucherEwayReadiness,
  generateEwayBillJson,
  exportSingleEwayJson,
  saveVoucherEwayTransport,
  recordEwayBillDetails
} from '../../engine/gst/ewayAndEinvoiceEngine';
import { validateEwayBillJson } from '../../engine/gst/ewayJsonValidator';
import {
  listEwayCenterItems,
  bulkExportEwayCenter,
  listEwayExportHistory,
  redownloadEwayExport,
  markEwayManualGenerated,
  markEwayProblemStatus
} from '../../engine/gst/ewayCenterEngine';
import { importEwayPortalResult } from '../../engine/gst/ewayResultImporter';
import { generateEwayPartBUpdate, listEwayPartBHistory, validateEwayPartBJson } from '../../engine/gst/ewayPartBEngine';

export function executeEwayDomainQuery(db: SqliteDatabase, queryName: string, params?: any): { handled: boolean; result: any } {
  switch (queryName) {
    case 'gst:checkEwayReadiness':
      return { handled: true, result: checkVoucherEwayReadiness(db, params?.voucherId) };
    case 'gst:validateEwayJson':
      return { handled: true, result: validateEwayBillJson(params?.payload) };
    case 'gst:generateEwayBill':
      return { handled: true, result: generateEwayBillJson(db, params?.voucherId) };
    case 'gst:exportEwayJson':
      return { handled: true, result: exportSingleEwayJson(db, params?.voucherId, { context: params?.context }) };
    case 'gst:saveEwayTransport':
      return { handled: true, result: saveVoucherEwayTransport(db, params) };
    case 'gst:recordEwayDetails':
      return { handled: true, result: recordEwayBillDetails(db, params) };
    case 'gst:listEwayCenter':
      return { handled: true, result: listEwayCenterItems(db, params) };
    case 'gst:bulkExportEway':
      return { handled: true, result: bulkExportEwayCenter(db, params) };
    case 'gst:listEwayExportHistory':
      return { handled: true, result: listEwayExportHistory(db) };
    case 'gst:redownloadEwayExport':
      return { handled: true, result: redownloadEwayExport(db, params?.historyId, params?.context) };
    case 'gst:markEwayGenerated':
      return { handled: true, result: markEwayManualGenerated(db, params) };
    case 'gst:markEwayProblem':
      return { handled: true, result: markEwayProblemStatus(db, params) };
    case 'gst:importEwayResult':
      return { handled: true, result: importEwayPortalResult(db, params) };
    case 'gst:generateEwayPartB':
      return { handled: true, result: generateEwayPartBUpdate(db, params) };
    case 'gst:validateEwayPartB':
      return { handled: true, result: validateEwayPartBJson(params?.payload) };
    case 'gst:listEwayPartBHistory':
      return { handled: true, result: listEwayPartBHistory(db, params?.voucherId) };
    default:
      return { handled: false, result: null };
  }
}
