/**
 * LekhaPro: E-Way Bill & E-Invoice (IRN) Payload Generation Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (integer paise in engine, divided only for portal export).
 */

import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { getDefaultGstRegistration } from './gstMasters';

function toRupees(paise: number): number {
  return Number(((paise || 0) / 100).toFixed(2));
}

function resolveVoucherItemsForDispatch(db: SqliteDatabase, v: any) {
  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC').all(v.id) as any[];
  const movs = db.prepare(`
    SELECT sm.*, si.name AS item_name, si.hsn_code, u.symbol AS unit_symbol
    FROM stock_movements sm
    LEFT JOIN stock_items si ON sm.item_id = si.id
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE sm.voucher_id = ? ORDER BY sm.voucher_entry_index ASC
  `).all(v.id) as any[];

  if (gstLines.length > 0) {
    return gstLines.map((gl, idx) => {
      const m = movs[idx] || movs.find((x) => (x.hsn_code || '') === (gl.hsn || ''));
      const qty = m ? Math.max(0.001, Number(((m.qty_milli || 1000) / 1000).toFixed(3))) : 1;
      const unit = m?.unit_symbol ? String(m.unit_symbol).toUpperCase().slice(0, 3) : 'NOS';
      return {
        lineNo: gl.line_no,
        name: m?.item_name || `HSN-${gl.hsn}`,
        hsn: gl.hsn || '9999',
        qty,
        unit,
        taxablePaise: gl.taxable_paise || 0,
        ratePercent: (gl.rate_bp || 0) / 100,
        cgstPaise: gl.cgst_paise || 0,
        sgstPaise: gl.sgst_paise || 0,
        igstPaise: gl.igst_paise || 0
      };
    });
  }

  if (movs.length > 0) {
    return movs.map((m, idx) => ({
      lineNo: idx + 1,
      name: m.item_name || `HSN-${m.hsn_code || '9999'}`,
      hsn: m.hsn_code || '9999',
      qty: Math.max(0.001, Number(((m.qty_milli || 1000) / 1000).toFixed(3))),
      unit: (m.unit_symbol || 'NOS').toUpperCase().slice(0, 3),
      taxablePaise: m.amount_paise || 0,
      ratePercent: m.gst_rate_percent || 0,
      cgstPaise: m.cgst_paise || 0,
      sgstPaise: m.sgst_paise || 0,
      igstPaise: m.igst_paise || 0
    }));
  }

  const totalTax = (v.cgst_paise || 0) + (v.sgst_paise || 0) + (v.igst_paise || 0);
  const inferredRate = v.subtotal_paise > 0 && totalTax > 0 ? Math.round((totalTax * 100) / v.subtotal_paise) : 0;
  return [{
    lineNo: 1,
    name: v.narration || 'Goods / Services',
    hsn: '9999',
    qty: 1,
    unit: 'NOS',
    taxablePaise: v.subtotal_paise || 0,
    ratePercent: inferredRate,
    cgstPaise: v.cgst_paise || 0,
    sgstPaise: v.sgst_paise || 0,
    igstPaise: v.igst_paise || 0
  }];
}

function loadSellerContext(db: SqliteDatabase) {
  const reg = getDefaultGstRegistration(db);
  const settings = db.prepare('SELECT company_name, trade_name, gstin, address, state, state_code FROM settings LIMIT 1').get() as any;
  const gstin = reg?.gstin || settings?.gstin || '';
  const stateCode = (reg?.state_code || settings?.state_code || gstin.slice(0, 2) || '29').padStart(2, '0');
  return {
    gstin,
    legalName: reg?.legal_name || settings?.company_name || 'Company',
    tradeName: reg?.trade_name || settings?.trade_name || settings?.company_name || 'Company',
    address: settings?.address || 'Business Premises',
    city: settings?.state || 'India',
    stateCode
  };
}

export function generateEwayBillJson(db: SqliteDatabase, voucherId: string): any {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code
    FROM vouchers v LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id WHERE v.id = ?
  `).get(voucherId) as any;

  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);
  const seller = loadSellerContext(db);
  const myStateCode = parseInt(seller.stateCode, 10) || 29;
  const toGstin = v.party_gstin || 'URP';
  const toStateCode = parseInt(v.party_state_code || toGstin.slice(0, 2) || seller.stateCode, 10) || myStateCode;
  const items = resolveVoucherItemsForDispatch(db, v);

  return {
    version: '1.0.1118',
    billLists: [{
      userGstin: seller.gstin || 'URP',
      supplyType: 'O',
      subSupplyType: '1',
      docType: v.voucher_type === 'Credit Note' ? 'CNT' : v.voucher_type === 'Debit Note' ? 'DNT' : 'INV',
      docNo: v.voucher_number,
      docDate: v.date.split('-').reverse().join('/'),
      fromGstin: seller.gstin || 'URP',
      fromTrdName: seller.tradeName,
      fromStateCode: myStateCode,
      toGstin,
      toTrdName: v.party_name || 'Customer',
      toStateCode,
      totalValue: toRupees(v.subtotal_paise || 0),
      cgstValue: toRupees(v.cgst_paise || 0),
      sgstValue: toRupees(v.sgst_paise || 0),
      igstValue: toRupees(v.igst_paise || 0),
      cessValue: 0,
      totInvValue: toRupees(v.total_paise || 0),
      transMode: '1',
      transDistance: String(v.distance_km || 50),
      transporterId: v.transporter_id || undefined,
      vehicleNo: v.vehicle_number || undefined,
      itemList: items.map((it) => ({
        itemNo: it.lineNo,
        productName: it.name,
        hsnCode: parseInt(it.hsn || '9999', 10),
        quantity: it.qty,
        qtyUnit: it.unit,
        taxableAmount: toRupees(it.taxablePaise),
        cgstRate: v.is_interstate ? 0 : it.ratePercent / 2,
        sgstRate: v.is_interstate ? 0 : it.ratePercent / 2,
        igstRate: v.is_interstate ? it.ratePercent : 0,
        cessRate: 0
      }))
    }]
  };
}

export function generateEinvoiceJson(db: SqliteDatabase, voucherId: string): any {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code,
      pl.address AS party_address, pl.state AS party_state
    FROM vouchers v LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id WHERE v.id = ?
  `).get(voucherId) as any;

  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);
  const seller = loadSellerContext(db);
  const items = resolveVoucherItemsForDispatch(db, v);
  const buyerPos = (v.place_of_supply || v.party_state_code || v.party_gstin?.slice(0, 2) || seller.stateCode).padStart(2, '0');

  return {
    Version: '1.1',
    TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: v.is_rcm ? 'Y' : 'N' },
    DocDtls: {
      Typ: v.voucher_type === 'Credit Note' ? 'CRN' : v.voucher_type === 'Debit Note' ? 'DBN' : 'INV',
      No: v.voucher_number,
      Dt: v.date.split('-').reverse().join('/')
    },
    SellerDtls: {
      Gstin: seller.gstin,
      LglNm: seller.legalName,
      TrdNm: seller.tradeName,
      Pos: seller.stateCode,
      Addr1: seller.address,
      Loc: seller.city,
      Stcd: seller.stateCode
    },
    BuyerDtls: {
      Gstin: v.party_gstin || 'URP',
      LglNm: v.party_name || 'Buyer',
      Pos: buyerPos,
      Addr1: v.party_address || 'Buyer Premises',
      Loc: v.party_state || 'India',
      Stcd: (v.party_state_code || buyerPos).padStart(2, '0')
    },
    ValDtls: {
      AssVal: toRupees(v.subtotal_paise || 0),
      CgstVal: toRupees(v.cgst_paise || 0),
      SgstVal: toRupees(v.sgst_paise || 0),
      IgstVal: toRupees(v.igst_paise || 0),
      CesVal: 0,
      RndOffAmt: toRupees(v.round_off_paise || 0),
      TotInvVal: toRupees(v.total_paise || 0)
    },
    ItemList: items.map((it) => ({
      SlNo: String(it.lineNo),
      PrdDesc: it.name,
      IsServc: String(it.hsn).startsWith('99') ? 'Y' : 'N',
      HsnCd: it.hsn,
      Qty: it.qty,
      Unit: it.unit,
      UnitPrice: Number(((it.taxablePaise / (it.qty || 1)) / 100).toFixed(2)),
      TotAmt: toRupees(it.taxablePaise),
      AssAmt: toRupees(it.taxablePaise),
      GstRt: it.ratePercent,
      IgstAmt: toRupees(it.igstPaise),
      CgstAmt: toRupees(it.cgstPaise),
      SgstAmt: toRupees(it.sgstPaise),
      CesAmt: 0,
      TotItemVal: toRupees(it.taxablePaise + it.igstPaise + it.cgstPaise + it.sgstPaise)
    }))
  };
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
