/**
 * LekhaPro: Phase 7B-1 — NIC E-Way Bill Part-B Vehicle Update JSON & History Engine
 * Produces validated Part-B vehicle update JSON (new vehicle, reason, place, state, date),
 * updates the voucher's active vehicle, and stores full update history in SQLite.
 * Rule: Strictly <= 300 lines. All writes through SQLite + `withAudit`.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { formatEwayDateIst, validateIndianVehicleNumber } from '../../../src/shared/ewayTransportValidator';

export type PartBReasonCode = '1' | '2' | '3' | '4';

export interface EwayPartBInput {
  voucherId: string;
  ewayBillNo?: string;
  newVehicleNo: string;
  vehicleType?: 'R' | 'O';
  fromPlace: string;
  fromState: number;
  reasonCode: PartBReasonCode;
  reasonRem?: string;
  transMode?: '1' | '2' | '3' | '4';
  transDocNo?: string;
  transDocDate?: string; // YYYY-MM-DD
  performedBy?: string;
  context?: any;
}

export interface EwayPartBHistoryRecord {
  id: string;
  voucherId: string;
  ewayBillNo: string;
  oldVehicleNo: string | null;
  newVehicleNo: string;
  vehicleType: string;
  fromPlace: string;
  fromState: number;
  reasonCode: string;
  reasonRem: string | null;
  transMode: string;
  transDocNo: string | null;
  transDocDate: string | null;
  fileName: string;
  createdAt: string;
  createdBy: string;
}

export interface EwayPartBValidationResult {
  valid: boolean;
  errors: Array<{ field: string; message: string }>;
}

const DMY_RE = /^\d{2}\/\d{2}\/\d{4}$/;
const REASON_CODES = new Set(['1', '2', '3', '4']);
const TRANS_MODES = new Set(['1', '2', '3', '4']);

export function validateEwayPartBJson(payload: unknown): EwayPartBValidationResult {
  const errors: Array<{ field: string; message: string }> = [];
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: [{ field: '$', message: 'Part-B payload must be an object.' }] };
  }
  const p = payload as Record<string, any>;
  if (!/^[0-9]{12}$/.test(String(p.ewbNo || ''))) {
    errors.push({ field: 'ewbNo', message: 'ewbNo must be a 12-digit E-Way Bill number.' });
  }
  const mode = String(p.transMode || '');
  if (!TRANS_MODES.has(mode)) {
    errors.push({ field: 'transMode', message: 'transMode must be 1 (Road), 2 (Rail), 3 (Air), or 4 (Ship).' });
  }
  if (mode === '1') {
    const vCheck = validateIndianVehicleNumber(String(p.vehicleNo || ''));
    if (!vCheck.valid) {
      errors.push({ field: 'vehicleNo', message: vCheck.error || 'Valid Indian vehicle number is required.' });
    }
    if (!['R', 'O'].includes(String(p.vehicleType || ''))) {
      errors.push({ field: 'vehicleType', message: 'vehicleType must be "R" or "O".' });
    }
  } else {
    if (!String(p.transDocNo || '').trim()) {
      errors.push({ field: 'transDocNo', message: 'transDocNo is required for Rail, Air, or Ship.' });
    }
    if (!DMY_RE.test(String(p.transDocDate || ''))) {
      errors.push({ field: 'transDocDate', message: 'transDocDate must be DD/MM/YYYY.' });
    }
  }
  if (typeof p.fromPlace !== 'string' || p.fromPlace.trim().length < 2) {
    errors.push({ field: 'fromPlace', message: 'fromPlace (city/town of vehicle change) is required.' });
  }
  if (typeof p.fromState !== 'number' || !Number.isInteger(p.fromState) || p.fromState < 1 || p.fromState > 99) {
    errors.push({ field: 'fromState', message: 'fromState must be a valid 2-digit GST state code.' });
  }
  if (!REASON_CODES.has(String(p.reasonCode || ''))) {
    errors.push({ field: 'reasonCode', message: 'reasonCode must be 1 (Breakdown), 2 (Transshipment), 3 (Others), or 4 (First Time).' });
  }
  if (String(p.reasonCode) === '3' && (!p.reasonRem || String(p.reasonRem).trim().length < 3)) {
    errors.push({ field: 'reasonRem', message: 'reasonRem is required when reasonCode is 3 (Others).' });
  }
  return { valid: errors.length === 0, errors };
}

export function generateEwayPartBUpdate(
  db: SqliteDatabase,
  input: EwayPartBInput
): { updateId: string; fileName: string; json: Record<string, any>; jsonText: string } {
  const v = db.prepare('SELECT id, voucher_number, eway_bill_no, vehicle_number, is_cancelled FROM vouchers WHERE id = ?').get(input.voucherId) as any;
  if (!v) throw new Error(`Voucher with id ${input.voucherId} not found.`);
  if (v.is_cancelled) throw new Error('Cannot update Part-B vehicle details on a cancelled voucher.');

  const ewbNo = String(input.ewayBillNo || v.eway_bill_no || '').trim();
  const mode = input.transMode || '1';
  const vehType = input.vehicleType || 'R';
  const cleanVeh = input.newVehicleNo ? validateIndianVehicleNumber(input.newVehicleNo).normalized : '';
  const transDocDateDmy = input.transDocDate ? formatEwayDateIst(input.transDocDate) : '';

  const payload: Record<string, any> = {
    ewbNo: /^[0-9]{12}$/.test(ewbNo) ? Number(ewbNo) : ewbNo,
    vehicleNo: cleanVeh,
    fromPlace: (input.fromPlace || '').trim().slice(0, 50),
    fromState: Math.round(Number(input.fromState || 0)),
    reasonCode: input.reasonCode,
    reasonRem: (input.reasonRem || '').trim().slice(0, 50),
    transMode: mode,
    vehicleType: vehType,
    ...(input.transDocNo?.trim() ? { transDocNo: input.transDocNo.trim().slice(0, 15) } : {}),
    ...(transDocDateDmy ? { transDocDate: transDocDateDmy } : {})
  };

  const validation = validateEwayPartBJson(payload);
  if (!validation.valid) {
    throw new Error(`Part-B validation failed: ${validation.errors.map((e) => `${e.field}: ${e.message}`).join(' | ')}`);
  }

  const updateId = `ewbpb_${crypto.randomUUID().slice(0, 12)}`;
  const nowIso = new Date().toISOString();
  const actor = input.performedBy || input.context?.userId || 'User';
  const fileName = `EWB_PartB_${ewbNo}_${cleanVeh || 'DOC'}.json`;
  const jsonText = JSON.stringify(payload, null, 2);

  withAudit<boolean>({
    db,
    entityType: 'eway_part_b_update',
    entityId: input.voucherId,
    action: 'ALTER',
    loadBefore: () => ({ vehicleNumber: v.vehicle_number || null, ewayBillNo: ewbNo }),
    operation: () => {
      db.prepare(`
        INSERT INTO eway_part_b_updates (
          id, voucher_id, eway_bill_no, old_vehicle_no, new_vehicle_no, vehicle_type,
          from_place, from_state, reason_code, reason_rem, trans_mode,
          trans_doc_no, trans_doc_date, file_name, payload_json, created_at, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        updateId, input.voucherId, ewbNo, v.vehicle_number || null, cleanVeh, vehType,
        payload.fromPlace, payload.fromState, input.reasonCode, payload.reasonRem || null, mode,
        payload.transDocNo || null, input.transDocDate || null, fileName, jsonText, nowIso, actor
      );
      db.prepare(`
        UPDATE vouchers SET vehicle_number = ?, vehicle_type = ?, transport_mode = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(cleanVeh || v.vehicle_number || null, vehType, mode, input.voucherId);
      return true;
    },
    loadAfter: () => ({ updateId, newVehicleNo: cleanVeh, reasonCode: input.reasonCode }),
    context: input.context
  });

  return { updateId, fileName, json: payload, jsonText };
}

export function listEwayPartBHistory(db: SqliteDatabase, voucherId?: string): EwayPartBHistoryRecord[] {
  const rows = voucherId
    ? (db.prepare('SELECT * FROM eway_part_b_updates WHERE voucher_id = ? ORDER BY created_at DESC').all(voucherId) as any[])
    : (db.prepare('SELECT * FROM eway_part_b_updates ORDER BY created_at DESC').all() as any[]);
  return rows.map((r) => ({
    id: r.id,
    voucherId: r.voucher_id,
    ewayBillNo: r.eway_bill_no,
    oldVehicleNo: r.old_vehicle_no || null,
    newVehicleNo: r.new_vehicle_no,
    vehicleType: r.vehicle_type,
    fromPlace: r.from_place,
    fromState: r.from_state,
    reasonCode: r.reason_code,
    reasonRem: r.reason_rem || null,
    transMode: r.trans_mode,
    transDocNo: r.trans_doc_no || null,
    transDocDate: r.trans_doc_date || null,
    fileName: r.file_name,
    createdAt: r.created_at,
    createdBy: r.created_by
  }));
}
