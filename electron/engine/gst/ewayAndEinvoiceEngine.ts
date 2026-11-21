/**
 * LekhaPro: E-Way Bill & E-Invoice (IRN) Payload Generation Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (integer paise in engine, divided only for portal export).
 */

import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { getDefaultGstRegistration } from './gstMasters';

export function generateEwayBillJson(
  db: SqliteDatabase,
  voucherId: string
): any {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.id = ?
  `).get(voucherId) as any;

  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);

  const reg = getDefaultGstRegistration(db);
  const myGstin = reg ? reg.gstin : '29AABCL1234F1Z5';
  const myStateCode = reg ? parseInt(reg.state_code, 10) : 29;

  const toGstin = v.party_gstin || 'URP';
  const toStateCode = v.party_state_code ? parseInt(v.party_state_code, 10) : 29;

  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ?').all(voucherId) as any[];

  return {
    version: '1.0.1118',
    billLists: [{
      userGstin: myGstin,
      supplyType: 'O',
      subSupplyType: '1',
      docType: 'INV',
      docNo: v.voucher_number,
      docDate: v.date.split('-').reverse().join('/'),
      fromGstin: myGstin,
      fromTrdName: reg?.trade_name || reg?.legal_name || 'My Company',
      fromStateCode: myStateCode,
      toGstin,
      toTrdName: v.party_name || 'Customer',
      toStateCode,
      totalValue: Math.round(v.total_paise / 100),
      cgstValue: Math.round(v.cgst_paise / 100),
      sgstValue: Math.round(v.sgst_paise / 100),
      igstValue: Math.round(v.igst_paise / 100),
      cessValue: 0,
      totInvValue: Math.round(v.total_paise / 100),
      transMode: '1',
      transDistance: '50',
      itemList: gstLines.map((gl) => ({
        itemNo: gl.line_no,
        productName: `HSN-${gl.hsn}`,
        hsnCode: parseInt(gl.hsn || '9999', 10),
        quantity: 1,
        qtyUnit: 'NOS',
        taxableAmount: Math.round(gl.taxable_paise / 100),
        cgstRate: gl.rate_bp / 200,
        sgstRate: gl.rate_bp / 200,
        igstRate: gl.rate_bp / 100,
        cessRate: 0
      }))
    }]
  };
}

export function generateEinvoiceJson(
  db: SqliteDatabase,
  voucherId: string
): any {
  const v = db.prepare(`
    SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.id = ?
  `).get(voucherId) as any;

  if (!v) throw new Error(`Voucher with id ${voucherId} not found.`);
  const reg = getDefaultGstRegistration(db);

  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ?').all(voucherId) as any[];

  return {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: 'B2B',
      RegRev: v.is_rcm ? 'Y' : 'N'
    },
    DocDtls: {
      Typ: v.voucher_type === 'Credit Note' ? 'CRN' : v.voucher_type === 'Debit Note' ? 'DBN' : 'INV',
      No: v.voucher_number,
      Dt: v.date.split('-').reverse().join('/')
    },
    SellerDtls: {
      Gstin: reg?.gstin || '29AABCL1234F1Z5',
      LglNm: reg?.legal_name || 'My Company',
      Pos: reg?.state_code || '29',
      Addr1: 'Business Premises',
      Loc: 'Bengaluru',
      Pin: 560001,
      Stcd: reg?.state_code || '29'
    },
    BuyerDtls: {
      Gstin: v.party_gstin || '29XYZAB1234C1Z1',
      LglNm: v.party_name || 'Buyer Company',
      Pos: v.place_of_supply || v.party_state_code || '29',
      Addr1: 'Buyer Premises',
      Loc: 'City',
      Pin: 560002,
      Stcd: v.party_state_code || '29'
    },
    ValDtls: {
      AssVal: Math.round(v.subtotal_paise / 100),
      CgstVal: Math.round(v.cgst_paise / 100),
      SgstVal: Math.round(v.sgst_paise / 100),
      IgstVal: Math.round(v.igst_paise / 100),
      CesVal: 0,
      RndOffAmt: Math.round(v.round_off_paise / 100),
      TotInvVal: Math.round(v.total_paise / 100)
    },
    ItemList: gstLines.map((gl) => ({
      SlNo: String(gl.line_no),
      PrdDesc: `HSN-${gl.hsn}`,
      IsServc: gl.hsn.startsWith('99') ? 'Y' : 'N',
      HsnCd: gl.hsn,
      Qty: 1,
      Unit: 'NOS',
      UnitPrice: Math.round(gl.taxable_paise / 100),
      TotAmt: Math.round(gl.taxable_paise / 100),
      AssAmt: Math.round(gl.taxable_paise / 100),
      GstRt: gl.rate_bp / 100,
      IgstAmt: Math.round(gl.igst_paise / 100),
      CgstAmt: Math.round(gl.cgst_paise / 100),
      SgstAmt: Math.round(gl.sgst_paise / 100),
      CesAmt: 0,
      TotItemVal: Math.round((gl.taxable_paise + gl.igst_paise + gl.cgst_paise + gl.sgst_paise) / 100)
    }))
  };
}

export function recordEinvoiceResponse(
  db: SqliteDatabase,
  input: {
    voucherId: string;
    irn: string;
    ackNo?: string;
    ackDate?: string;
    signedQrCode?: string;
    context?: any;
  }
): void {
  withAudit<boolean>({
    db,
    entityType: 'einvoice_irn',
    entityId: input.voucherId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT irn, irn_ack_no FROM vouchers WHERE id = ?').get(input.voucherId),
    operation: () => {
      db.prepare(`
        UPDATE vouchers SET
          irn = ?, irn_ack_no = ?, irn_ack_date = ?, irn_qr_code = ?
        WHERE id = ?
      `).run(
        input.irn.trim(),
        input.ackNo || null,
        input.ackDate || null,
        input.signedQrCode || null,
        input.voucherId
      );
      return true;
    },
    loadAfter: () => true,
    context: input.context
  });
}

export function recordEwayBillDetails(
  db: SqliteDatabase,
  input: {
    voucherId: string;
    ewayBillNo: string;
    ewayBillDate: string;
    context?: any;
  }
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
      `).run(input.ewayBillNo.trim(), input.ewayBillDate, input.voucherId);
      return true;
    },
    loadAfter: () => true,
    context: input.context
  });
}
