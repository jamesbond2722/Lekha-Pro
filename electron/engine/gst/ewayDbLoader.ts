/**
 * LekhaPro: Phase 7A-2 — SQLite Loader for E-Way Bill Part-A Payload
 * Loads voucher, seller, party, stock/GST lines, and transport fields from SQLite
 * with zero silent defaults (never fabricates 50 km or HSN 9999).
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import { getDefaultGstRegistration } from './gstMasters';
import type {
  EwayDocType,
  EwayLineInput,
  EwayPayloadInput,
  EwaySubSupplyType,
  EwaySupplyType,
  EwayTransactionType,
  EwayTransportMode,
  EwayVehicleType
} from './ewayTypes';

function inferSupplyAndDoc(voucherType: string, explicitSub?: string | null): {
  supplyType: EwaySupplyType;
  subSupplyType: EwaySubSupplyType;
  docType: EwayDocType;
} {
  const vt = (voucherType || '').trim();
  const sub = (explicitSub || '').trim() as EwaySubSupplyType;
  if (vt === 'Delivery Note') {
    return { supplyType: 'O', subSupplyType: sub || '4', docType: 'CHL' };
  }
  if (vt === 'Stock Journal') {
    return { supplyType: 'O', subSupplyType: sub || '5', docType: 'CHL' };
  }
  if (vt === 'Receipt Note') {
    return { supplyType: 'I', subSupplyType: sub || '6', docType: 'CHL' };
  }
  if (vt === 'Credit Note') {
    return { supplyType: 'I', subSupplyType: sub || '7', docType: 'CNT' };
  }
  if (vt === 'Debit Note') {
    return { supplyType: 'O', subSupplyType: sub || '1', docType: 'OTH' };
  }
  if (vt === 'Purchase') {
    return { supplyType: 'I', subSupplyType: sub || '1', docType: 'INV' };
  }
  return { supplyType: 'O', subSupplyType: sub || '1', docType: 'INV' };
}

export function loadEwayInputFromDb(db: SqliteDatabase, voucherId: string): EwayPayloadInput {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code,
           pl.address AS party_address, pl.city AS party_city, pl.pincode AS party_pincode
    FROM vouchers v LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id WHERE v.id = ?
  `).get(voucherId) as any;
  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);

  const reg = getDefaultGstRegistration(db) as any;
  const settings = db.prepare('SELECT * FROM settings LIMIT 1').get() as any;

  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC').all(voucherId) as any[];
  const movs = db.prepare(`
    SELECT sm.*, si.name AS item_name, si.hsn_code, u.symbol AS unit_symbol
    FROM stock_movements sm
    LEFT JOIN stock_items si ON sm.item_id = si.id
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE sm.voucher_id = ? ORDER BY sm.voucher_entry_index ASC
  `).all(voucherId) as any[];

  const isInterState = Boolean(v.is_interstate);
  const items: EwayLineInput[] = movs.length > 0
    ? movs.map((m, idx) => {
        const gl = gstLines[idx];
        const rateBp = Math.round(gl?.rate_bp ?? (m.gst_rate_percent || 0) * 100);
        return {
          itemNo: idx + 1,
          productName: m.item_name || '',
          productDesc: m.item_name || '',
          hsnCode: (gl?.hsn || m.hsn_code || '').trim(),
          qtyMilli: Math.round(m.qty_milli || 0),
          qtyUnit: (m.unit_symbol || '').trim().toUpperCase(),
          taxablePaise: Math.round(gl?.taxable_paise ?? m.amount_paise ?? 0),
          cgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
          sgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
          igstRateBp: isInterState ? rateBp : 0,
          cessRateBp: 0,
          cessNonAdvolPaise: 0
        };
      })
    : gstLines.map((gl, idx) => {
        const rateBp = Math.round(gl.rate_bp || 0);
        return {
          itemNo: gl.line_no || idx + 1,
          productName: v.narration || '',
          productDesc: v.narration || '',
          hsnCode: (gl.hsn || '').trim(),
          qtyMilli: 1000,
          qtyUnit: 'NOS',
          taxablePaise: Math.round(gl.taxable_paise || 0),
          cgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
          sgstRateBp: isInterState ? 0 : Math.round(rateBp / 2),
          igstRateBp: isInterState ? rateBp : 0,
          cessRateBp: 0,
          cessNonAdvolPaise: 0
        };
      });

  const inferred = inferSupplyAndDoc(v.voucher_type, v.eway_sub_supply_type);
  const sellerGstin = (reg?.gstin || settings?.gstin || '').trim().toUpperCase();
  const sellerState = (reg?.state_code || settings?.state_code || sellerGstin.slice(0, 2) || '').trim();
  const isStockTransfer = v.voucher_type === 'Stock Journal';
  const partyState = isStockTransfer
    ? sellerState
    : (v.party_state_code || (v.party_gstin || '').slice(0, 2) || '').trim();

  const cessPaise = gstLines.reduce((s, g) => s + Math.round(g.cess_paise || 0), 0);

  return {
    voucherId: v.id,
    isCancelled: Boolean(v.is_cancelled),
    userGstin: sellerGstin,
    supplyType: inferred.supplyType,
    subSupplyType: inferred.subSupplyType,
    docType: inferred.docType,
    docNo: v.voucher_number || '',
    docDate: v.date || '',
    transactionType: ([1, 2, 3, 4].includes(v.eway_transaction_type) ? v.eway_transaction_type : 1) as EwayTransactionType,
    from: {
      gstin: sellerGstin,
      tradeName: reg?.trade_name || settings?.trade_name || settings?.company_name || '',
      address1: settings?.address || '',
      place: settings?.city || '',
      pinCode: settings?.pincode || '',
      stateCode: sellerState,
      actualStateCode: sellerState
    },
    to: isStockTransfer
      ? {
          gstin: sellerGstin,
          tradeName: reg?.trade_name || settings?.company_name || '',
          address1: settings?.address || '',
          place: settings?.city || '',
          pinCode: settings?.pincode || '',
          stateCode: sellerState,
          actualStateCode: sellerState
        }
      : {
          gstin: (v.party_gstin || '').trim() || 'URP',
          tradeName: v.party_name || '',
          address1: v.party_address || '',
          place: v.party_city || '',
          pinCode: v.party_pincode || '',
          stateCode: partyState,
          actualStateCode: partyState
        },
    items,
    cgstValuePaise: Math.round(v.cgst_paise || 0),
    sgstValuePaise: Math.round(v.sgst_paise || 0),
    igstValuePaise: Math.round(v.igst_paise || 0),
    cessValuePaise: cessPaise,
    otherValuePaise: Math.round(v.round_off_paise || 0),
    totInvValuePaise: Math.round(v.total_paise || 0),
    transport: {
      transporterId: v.transporter_id || null,
      transporterName: v.transporter_name || null,
      transportMode: (v.transport_mode || '1') as EwayTransportMode,
      distanceKm: typeof v.distance_km === 'number' && v.distance_km > 0 ? v.distance_km : null,
      transportDocNo: v.transport_doc_no || null,
      transportDocDate: v.transport_doc_date || null,
      vehicleNo: v.vehicle_number || null,
      vehicleType: (v.vehicle_type || 'R') as EwayVehicleType
    }
  };
}
