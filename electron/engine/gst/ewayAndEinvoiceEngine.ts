/**
 * LekhaPro: E-Way Bill & E-Invoice (IRN) Payload Generation Engine
 * Rule: Strictly <= 300 lines.
 * Rule: Zero float money (integer paise in engine, divided only for portal export).
 * Rule: Zero silent placeholders ('9999', 'Buyer Premises', 50 km, 'URP' guesses).
 */

import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { buildEinvoiceInv01Payload } from './einvoicePayloadBuilder';
import { loadEinvoiceInputFromDb } from './einvoiceDbLoader';
import { validateEinvoiceInv01Json } from './einvoiceJsonValidator';
import { loadEwayInputFromDb } from './ewayDbLoader';
import { buildEwayPartAPayload } from './ewayPayloadBuilder';
import { validateEwayBillJson } from './ewayJsonValidator';
import { checkEwayReadiness } from './ewayReadinessChecker';
import type { EwayReadinessResult, EwaySubSupplyType, EwayTransactionType, EwayTransportMode, EwayVehicleType } from './ewayTypes';

export function checkVoucherEwayReadiness(db: SqliteDatabase, voucherId: string): EwayReadinessResult {
  const input = loadEwayInputFromDb(db, voucherId);
  return checkEwayReadiness(input);
}

export function generateEwayBillJson(db: SqliteDatabase, voucherId: string): Record<string, any> {
  const input = loadEwayInputFromDb(db, voucherId);
  const payload = buildEwayPartAPayload(input);
  const check = validateEwayBillJson(payload);
  if (!check.valid) {
    const detail = check.errors.map((e) => `${e.path}: ${e.message}`).join(' | ');
    throw new Error(`E-Way Bill JSON schema validation failed: ${detail}`);
  }
  return payload;
}

export function exportSingleEwayJson(
  db: SqliteDatabase,
  voucherId: string,
  options?: { context?: any }
): { json: Record<string, any>; jsonText: string; suggestedFileName: string } {
  const payload = generateEwayBillJson(db, voucherId);
  const jsonText = JSON.stringify(payload, null, 2);
  const docNo = payload.billLists?.[0]?.docNo || voucherId;
  const safeDocNo = String(docNo).replace(/[^A-Za-z0-9_-]/g, '_');
  const suggestedFileName = `EWayBill_${safeDocNo}.json`;

  withAudit<boolean>({
    db,
    entityType: 'eway_export',
    entityId: voucherId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => true,
    loadAfter: () => ({
      suggestedFileName,
      docNo,
      totInvValue: payload.billLists?.[0]?.totInvValue,
      transDistance: payload.billLists?.[0]?.transDistance
    }),
    context: options?.context
  });

  return { json: payload, jsonText, suggestedFileName };
}

export interface SaveEwayTransportInput {
  voucherId: string;
  transporterId?: string | null;
  transporterName?: string | null;
  transportMode?: EwayTransportMode | null;
  vehicleNumber?: string | null;
  vehicleType?: EwayVehicleType | null;
  transportDocNo?: string | null;
  transportDocDate?: string | null;
  distanceKm?: number | null;
  ewaySubSupplyType?: EwaySubSupplyType | null;
  ewayTransactionType?: EwayTransactionType | null;
  context?: any;
}

export function saveVoucherEwayTransport(db: SqliteDatabase, input: SaveEwayTransportInput): { ok: boolean } {
  const existing = db.prepare('SELECT id, is_cancelled FROM vouchers WHERE id = ?').get(input.voucherId) as any;
  if (!existing) throw new Error(`Voucher with id ${input.voucherId} not found.`);
  if (existing.is_cancelled) throw new Error('Cannot update transport details on a cancelled voucher.');

  const cleanDist =
    input.distanceKm === null || input.distanceKm === undefined || Number.isNaN(Number(input.distanceKm))
      ? null
      : Math.round(Number(input.distanceKm));

  withAudit<boolean>({
    db,
    entityType: 'eway_transport',
    entityId: input.voucherId,
    action: 'ALTER',
    loadBefore: () =>
      db
        .prepare(
          `SELECT transporter_id, transporter_name, transport_mode, vehicle_number, vehicle_type,
                  transport_doc_no, transport_doc_date, distance_km, eway_sub_supply_type, eway_transaction_type
           FROM vouchers WHERE id = ?`
        )
        .get(input.voucherId),
    operation: () => {
      db.prepare(
        `UPDATE vouchers SET
          transporter_id = ?, transporter_name = ?, transport_mode = ?,
          vehicle_number = ?, vehicle_type = ?, transport_doc_no = ?,
          transport_doc_date = ?, distance_km = ?, eway_sub_supply_type = ?,
          eway_transaction_type = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      ).run(
        input.transporterId?.trim() ? input.transporterId.trim().toUpperCase() : null,
        input.transporterName?.trim() || null,
        input.transportMode || null,
        input.vehicleNumber?.trim() ? input.vehicleNumber.replace(/[\s-]+/g, '').toUpperCase() : null,
        input.vehicleType || null,
        input.transportDocNo?.trim() || null,
        input.transportDocDate?.trim() || null,
        cleanDist,
        input.ewaySubSupplyType || null,
        input.ewayTransactionType ?? null,
        input.voucherId
      );
      return true;
    },
    loadAfter: () => ({
      transporterId: input.transporterId || null,
      transporterName: input.transporterName || null,
      transportMode: input.transportMode || null,
      vehicleNumber: input.vehicleNumber || null,
      distanceKm: cleanDist
    }),
    context: input.context
  });

  return { ok: true };
}

export function generateEinvoiceJson(db: SqliteDatabase, voucherId: string, asOfDate?: string): any {
  const input = loadEinvoiceInputFromDb(db, voucherId, asOfDate);
  const payload = buildEinvoiceInv01Payload(input);
  const schemaCheck = validateEinvoiceInv01Json(payload);
  if (!schemaCheck.valid) {
    const detail = schemaCheck.errors.map((e) => `${e.path}: ${e.message}`).join(' | ');
    throw new Error(`e-Invoice JSON schema validation failed: ${detail}`);
  }
  return payload;
}

export function exportSingleEinvoiceJson(
  db: SqliteDatabase,
  voucherId: string,
  options?: { asOfDate?: string; context?: any }
): { json: Record<string, any>; jsonText: string; suggestedFileName: string } {
  const payload = generateEinvoiceJson(db, voucherId, options?.asOfDate);
  const jsonText = JSON.stringify(payload, null, 2);
  const safeDocNo = String(payload.DocDtls?.No || voucherId).replace(/[^A-Za-z0-9_-]/g, '_');
  const suggestedFileName = `eInvoice_${safeDocNo}.json`;

  withAudit<boolean>({
    db,
    entityType: 'einvoice_export',
    entityId: voucherId,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => true,
    loadAfter: () => ({ suggestedFileName, docNo: payload.DocDtls?.No, totInvVal: payload.ValDtls?.TotInvVal }),
    context: options?.context
  });

  return { json: payload, jsonText, suggestedFileName };
}

export function recordEinvoiceResponse(
  db: SqliteDatabase,
  input: { voucherId: string; irn: string; ackNo?: string; ackDate?: string; signedQrCode?: string; context?: any }
): void {
  withAudit<boolean>({
    db,
    entityType: 'einvoice_irn',
    entityId: input.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT irn, irn_ack_no FROM vouchers WHERE id = ?').get(input.voucherId),
    operation: () => {
      db.prepare(`
        UPDATE vouchers SET irn = ?, irn_ack_no = ?, irn_ack_date = ?, irn_qr_code = ? WHERE id = ?
      `).run(input.irn.trim(), input.ackNo || null, input.ackDate || null, input.signedQrCode || null, input.voucherId);
      return true;
    },
    loadAfter: () => true,
    context: input.context
  });
}

export function recordEwayBillDetails(
  db: SqliteDatabase,
  input: { voucherId: string; ewayBillNo: string; ewayBillDate: string; context?: any }
): void {
  withAudit<boolean>({
    db,
    entityType: 'eway_bill',
    entityId: input.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT eway_bill_no, eway_bill_date FROM vouchers WHERE id = ?').get(input.voucherId),
    operation: () => {
      db.prepare(`
        UPDATE vouchers SET eway_bill_no = ?, eway_bill_date = ? WHERE id = ?
      `).run(input.ewayBillNo.trim(), input.ewayBillDate || null, input.voucherId);
      return true;
    },
    loadAfter: () => true,
    context: input.context
  });
}
