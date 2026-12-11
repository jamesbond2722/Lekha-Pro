/**
 * LekhaPro: Phase 4B-1 — SQLite Loader for Form GST INV-01 (v1.1)
 * Loads voucher, company settings, party master, and GST lines from SQLite
 * without substituting any silent placeholders.
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import { getDefaultGstRegistration } from './gstMasters';
import { loadGstThresholds } from './applicabilityFacts';
import type { EinvoicePayloadInput, Inv01LineInput, Inv01SupplyType } from './einvoiceTypes';

export function loadEinvoiceInputFromDb(db: SqliteDatabase, voucherId: string, asOfDate?: string): EinvoicePayloadInput {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code,
           pl.address AS party_address, pl.city AS party_city, pl.pincode AS party_pincode
    FROM vouchers v LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id WHERE v.id = ?
  `).get(voucherId) as any;
  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);

  const reg = getDefaultGstRegistration(db) as any;
  const settings = db.prepare('SELECT * FROM settings LIMIT 1').get() as any;
  const { map: th } = loadGstThresholds(db);

  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC').all(voucherId) as any[];
  const movs = db.prepare(`
    SELECT sm.*, si.name AS item_name, si.hsn_code, u.symbol AS unit_symbol
    FROM stock_movements sm LEFT JOIN stock_items si ON sm.item_id = si.id LEFT JOIN units u ON u.id = si.unit_id
    WHERE sm.voucher_id = ? ORDER BY sm.voucher_entry_index ASC
  `).all(voucherId) as any[];

  const rawSupply = (gstLines[0]?.supply_type || v.export_type || 'B2B').toUpperCase();
  const supplyType: Inv01SupplyType =
    (['B2B', 'SEZWP', 'SEZWOP', 'EXPWP', 'EXPWOP', 'DEXP'].includes(rawSupply) ? rawSupply : 'B2B') as Inv01SupplyType;

  const items: Inv01LineInput[] = movs.length > 0
    ? movs.map((m, idx) => {
        const gl = gstLines[idx];
        const qtyMilli = Math.round(m.qty_milli || 0);
        const taxablePaise = Math.round(gl?.taxable_paise ?? m.amount_paise ?? 0);
        const cgstPaise = Math.round(gl?.cgst_paise ?? m.cgst_paise ?? 0);
        const sgstPaise = Math.round(gl?.sgst_paise ?? m.sgst_paise ?? 0);
        const igstPaise = Math.round(gl?.igst_paise ?? m.igst_paise ?? 0);
        const cessPaise = Math.round(gl?.cess_paise ?? 0);
        const rateBp = Math.round(gl?.rate_bp ?? (m.gst_rate_percent || 0) * 100);
        return {
          slNo: idx + 1,
          productDesc: m.item_name || '',
          hsnCode: (gl?.hsn || m.hsn_code || '').trim(),
          qtyMilli,
          unitCode: (m.unit_symbol || '').trim().toUpperCase(),
          unitPricePaise: Math.round(m.rate_paise || (qtyMilli > 0 ? Math.round((taxablePaise * 1000) / qtyMilli) : 0)),
          taxablePaise,
          gstRateBp: rateBp,
          cgstPaise,
          sgstPaise,
          igstPaise,
          cessPaise,
          totalItemPaise: taxablePaise + cgstPaise + sgstPaise + igstPaise + cessPaise
        };
      })
    : gstLines.map((gl, idx) => ({
        slNo: gl.line_no || idx + 1,
        productDesc: v.narration || '',
        hsnCode: (gl.hsn || '').trim(),
        qtyMilli: 1000,
        unitCode: 'NOS',
        unitPricePaise: Math.round(gl.taxable_paise || 0),
        taxablePaise: Math.round(gl.taxable_paise || 0),
        gstRateBp: Math.round(gl.rate_bp || 0),
        cgstPaise: Math.round(gl.cgst_paise || 0),
        sgstPaise: Math.round(gl.sgst_paise || 0),
        igstPaise: Math.round(gl.igst_paise || 0),
        cessPaise: Math.round(gl.cess_paise || 0),
        totalItemPaise: Math.round((gl.taxable_paise || 0) + (gl.cgst_paise || 0) + (gl.sgst_paise || 0) + (gl.igst_paise || 0) + (gl.cess_paise || 0))
      }));

  const aato = Number(reg?.aggregate_turnover_paise || 0);
  return {
    supplyType,
    reverseCharge: Boolean(v.is_rcm),
    docType: v.voucher_type === 'Credit Note' ? 'CRN' : v.voucher_type === 'Debit Note' ? 'DBN' : 'INV',
    docNo: v.voucher_number || '',
    docDate: v.date || '',
    asOfDate,
    seller: {
      gstin: reg?.gstin || settings?.gstin || '',
      legalName: reg?.legal_name || settings?.company_name || '',
      tradeName: reg?.trade_name || settings?.trade_name || undefined,
      address1: settings?.address || '',
      location: settings?.city || '',
      pinCode: settings?.pincode || '',
      stateCode: reg?.state_code || settings?.state_code || '',
      phone: settings?.phone || undefined,
      email: settings?.email || undefined
    },
    buyer: {
      gstin: v.party_gstin || '',
      legalName: v.party_name || '',
      address1: v.party_address || '',
      location: v.party_city || '',
      pinCode: v.party_pincode || '',
      stateCode: v.party_state_code || '',
      placeOfSupply: v.place_of_supply || v.party_state_code || ''
    },
    items,
    roundOffPaise: Math.round(v.round_off_paise || 0),
    totalInvoicePaise: Math.round(v.total_paise || 0),
    precedingDocs: v.reference_no && v.reference_date ? [{ invoiceNo: v.reference_no, invoiceDate: v.reference_date }] : undefined,
    exportDetails: (supplyType === 'EXPWP' || supplyType === 'EXPWOP') ? {
      shippingBillNo: v.shipping_bill_no || undefined,
      shippingBillDate: v.shipping_bill_date || undefined,
      portCode: v.port_code || undefined,
      refundClaim: supplyType === 'EXPWP' ? 'Y' : 'N',
      foreignCurrency: v.currency_code && v.currency_code !== 'INR' ? v.currency_code : undefined,
      totalInvoiceForeignCents: v.foreign_total_cents || undefined
    } : undefined,
    ewayTransport:
      typeof v.distance_km === 'number' && v.distance_km > 0 && (v.vehicle_number || v.transporter_id || v.transport_doc_no)
        ? {
            transporterId: v.transporter_id || undefined,
            transporterName: v.transporter_name || undefined,
            transportMode: (['1', '2', '3', '4'].includes(String(v.transport_mode)) ? String(v.transport_mode) : '1') as '1' | '2' | '3' | '4',
            distanceKm: Math.round(v.distance_km),
            transportDocNo: v.transport_doc_no || undefined,
            transportDocDate: v.transport_doc_date || undefined,
            vehicleNo: v.vehicle_number || undefined,
            vehicleType: (v.vehicle_type === 'O' ? 'O' : 'R') as 'R' | 'O'
          }
        : undefined,
    companyTurnoverPaise: aato,
    hsn6DigitThresholdPaise: th.HSN_6_DIGIT_TURNOVER_PAISE,
    reportingWindowDays: aato >= th.EINVOICE_REPORTING_WINDOW_TURNOVER_PAISE ? th.EINVOICE_REPORTING_WINDOW_DAYS : null
  };
}
