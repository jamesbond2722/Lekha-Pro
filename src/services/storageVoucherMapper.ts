import { Voucher } from '../types';
import { sortEntriesDebitFirst } from '../components/vouchers/voucherGridHelpers';

export function mapRawVouchers(vouchersRaw: any[], companyId: string): Voucher[] {
  return (vouchersRaw || []).map((v: any) => ({
    id: v.id,
    companyId,
    voucherNumber: v.voucher_number,
    voucherType: v.voucher_type,
    date: v.date,
    referenceNo: v.reference_no || undefined,
    referenceDate: v.reference_date || undefined,
    partyLedgerId: v.party_ledger_id || undefined,
    partyName: v.party_name || undefined,
    sourceVoucherId: v.source_voucher_id || undefined,
    isInterState: Boolean(v.is_interstate),
    isTaxInclusive: Boolean(v.is_tax_inclusive),
    isReverseCharge: Boolean(v.is_rcm),
    isOptional: Boolean(v.is_optional),
    isPostDated: Boolean(v.is_post_dated),
    instrumentType: v.instrument_type || undefined,
    chequeNo: v.cheque_no || undefined,
    chequeDate: v.cheque_date || undefined,
    bankName: v.bank_name || undefined,
    acPayee: v.ac_payee === undefined ? true : Boolean(v.ac_payee),
    transporterId: v.transporter_id || undefined,
    transporterName: v.transporter_name || undefined,
    transportMode: v.transport_mode || undefined,
    vehicleNumber: v.vehicle_number || undefined,
    vehicleType: v.vehicle_type || undefined,
    transportDocNo: v.transport_doc_no || undefined,
    transportDocDate: v.transport_doc_date || undefined,
    distanceKm: v.distance_km || undefined,
    ewaySubSupplyType: v.eway_sub_supply_type || undefined,
    ewayTransactionType: v.eway_transaction_type || undefined,
    ewayBillNo: v.eway_bill_no || undefined,
    ewayBillDate: v.eway_bill_date || undefined,
    ewayValidUpto: v.eway_valid_upto || undefined,
    ewayStatus: v.eway_status || undefined,
    irn: v.irn || undefined,
    irnAckNo: v.irn_ack_no || undefined,
    irnAckDate: v.irn_ack_date || undefined,
    irnQrCode: v.irn_qr_code || undefined,
    narration: v.narration || undefined,
    subtotalPaise: v.subtotal_paise || 0,
    cgstTotalPaise: v.cgst_paise || 0,
    sgstTotalPaise: v.sgst_paise || 0,
    igstTotalPaise: v.igst_paise || 0,
    roundOffPaise: v.round_off_paise || 0,
    totalAmountPaise: v.total_paise || 0,
    isCancelled: Boolean(v.is_cancelled),
    createdAt: v.created_at || '',
    updatedAt: v.updated_at || '',
    entries: Array.isArray(v.entries)
      ? sortEntriesDebitFirst(
          v.entries.map((e: any) => ({
            id: e.id,
            ledgerId: e.ledger_id,
            ledgerName: e.ledger_name || '',
            type: e.type,
            amountPaise: e.amount_paise,
            narration: e.narration || undefined,
            bankDate: e.bank_date || undefined
          }))
        )
      : [],
    stockEntries: Array.isArray(v.stock_movements) && v.stock_movements.length > 0
      ? v.stock_movements.map((sm: any) => ({
          id: sm.id,
          itemId: sm.item_id,
          itemName: sm.item_name || '',
          hsnCode: sm.hsn_code || '9999',
          qty: (sm.qty_milli || 0) / 1000,
          qtyMilli: sm.qty_milli || 0,
          freeQty: (sm.free_qty_milli || 0) / 1000,
          freeQtyMilli: sm.free_qty_milli || 0,
          unitSymbol: sm.unit_symbol || 'Nos',
          ratePaise: sm.rate_paise || 0,
          amountPaise: sm.amount_paise || 0,
          discountPercent: sm.discount_percent || 0,
          gstRatePercent: sm.gst_rate_percent || 0,
          cgstPaise: sm.cgst_paise || 0,
          sgstPaise: sm.sgst_paise || 0,
          igstPaise: sm.igst_paise || 0,
          totalPaise: sm.total_paise || 0,
          godownId: sm.godown_id || undefined,
          godownName: sm.godown_name || undefined,
          movementType: sm.movement_type || undefined,
          batchNo: sm.batch_no || undefined,
          mfgDate: sm.mfg_date || undefined,
          expiryDate: sm.expiry_date || undefined,
          serialNos: Array.isArray(sm.serial_nos) && sm.serial_nos.length > 0 ? sm.serial_nos : undefined,
          isTaxInclusive: Boolean(sm.is_tax_inclusive),
          inclusiveRatePaise: sm.inclusive_rate_paise || 0
        }))
      : undefined,
    billReferences: Array.isArray(v.bill_references) && v.bill_references.length > 0
      ? v.bill_references.map((b: any) => ({
          id: b.id,
          ledgerId: b.ledger_id,
          refType: b.ref_type,
          refName: b.ref_name,
          amountPaise: b.amount_paise,
          type: b.type,
          dueDate: b.due_date || undefined
        }))
      : undefined,
    charges: Array.isArray(v.charges) && v.charges.length > 0
      ? v.charges.map((c: any) => ({
          id: c.id,
          ledgerId: c.ledger_id,
          ledgerName: c.ledger_name || undefined,
          amountPaise: c.amount_paise,
          gstRateBp: c.gst_rate_bp || 0,
          taxableFlag: c.taxable_flag === 1
        }))
      : undefined,
    costCentres: Array.isArray(v.cost_centres) && v.cost_centres.length > 0
      ? v.cost_centres.map((cc: any) => ({
          entryIndex: cc.entry_index,
          costCentreId: cc.cost_centre_id,
          costCentreName: cc.cost_centre_name || undefined,
          amountPaise: cc.amount_paise
        }))
      : undefined,
    tdsDeduction: v.tds_deduction
      ? {
          partyId: v.tds_deduction.party_id,
          sectionCode: v.tds_deduction.section_code,
          basePaise: v.tds_deduction.base_paise,
          rateBp: v.tds_deduction.rate_bp,
          tdsPaise: v.tds_deduction.tds_paise
        }
      : undefined
  }));
}
