import { 
  Voucher, 
  Ledger, 
  StockItem, 
  StockGroup, 
  StockCategory,
  Godown,
  Unit,
  Company 
} from '../types';
import { requireDbBridge } from '../services/dbBridge';

/**
 * Every write goes to SQLite through the bridge. If the bridge is missing we
 * throw instead of silently pretending the save worked (engineering rule 3).
 */
function db() {
  return requireDbBridge();
}

export async function syncVoucherToDb(vch: Voucher): Promise<void> {
  const isInwardStock =
    vch.voucherType === 'Purchase' ||
    vch.voucherType === 'Credit Note' ||
    vch.voucherType === 'Receipt Note' ||
    vch.voucherType === 'Rejections In' ||
    vch.voucherType === 'Material In';
  const stockMovements = vch.stockEntries?.map((se) => ({
    itemId: se.itemId,
    godownId: se.godownId || undefined,
    batchNo: se.batchNo || undefined,
    mfgDate: se.mfgDate || undefined,
    expiryDate: se.expiryDate || undefined,
    movementType: (se.movementType || (isInwardStock ? 'IN' : 'OUT')) as 'IN' | 'OUT',
    qtyMilli: Math.round(se.qty * 1000),
    freeQtyMilli: se.freeQtyMilli ?? Math.round((se.freeQty || 0) * 1000),
    ratePaise: se.ratePaise,
    amountPaise: se.amountPaise,
    discountPercent: se.discountPercent || 0,
    gstRatePercent: se.gstRatePercent,
    cgstPaise: se.cgstPaise,
    sgstPaise: se.sgstPaise,
    igstPaise: se.igstPaise,
    totalPaise: se.totalPaise,
    isTaxInclusive: Boolean(se.isTaxInclusive),
    inclusiveRatePaise: se.inclusiveRatePaise || 0,
    serialNos: se.serialNos
  }));

  const res = await db().postVoucher({
    id: vch.id,
    voucherTypeId: `vtype_${vch.voucherType.toLowerCase().replace(/\s+/g, '_')}`,
    voucherType: vch.voucherType,
    voucherNumber: vch.voucherNumber,
    date: vch.date,
    referenceNo: vch.referenceNo,
    referenceDate: vch.referenceDate,
    partyLedgerId: vch.partyLedgerId,
    sourceVoucherId: vch.sourceVoucherId,
    isInterState: vch.isInterState,
    isRcm: Boolean(vch.isReverseCharge),
    isTaxInclusive: Boolean(vch.isTaxInclusive),
    isOptional: Boolean(vch.isOptional),
    isPostDated: Boolean(vch.isPostDated),
    instrumentType: vch.instrumentType,
    chequeNo: vch.chequeNo,
    chequeDate: vch.chequeDate,
    bankName: vch.bankName,
    acPayee: vch.acPayee !== false,
    transporterId: vch.transporterId,
    vehicleNumber: vch.vehicleNumber,
    distanceKm: vch.distanceKm,
    ewayBillNo: vch.ewayBillNo,
    currencyCode: vch.currencyCode || 'INR',
    exchangeRatePaise: vch.exchangeRatePaise || 100,
    foreignTotalCents: vch.foreignTotalCents || 0,
    narration: vch.narration,
    subtotalPaise: vch.subtotalPaise,
    cgstPaise: vch.cgstTotalPaise,
    sgstPaise: vch.sgstTotalPaise,
    igstPaise: vch.igstTotalPaise,
    roundOffPaise: vch.roundOffPaise,
    totalPaise: vch.totalAmountPaise,
    entries: vch.entries.map((e) => ({
      id: e.id,
      ledgerId: e.ledgerId,
      type: e.type,
      amountPaise: e.amountPaise,
      narration: e.narration
    })),
    stockMovements,
    charges: vch.charges?.map((c) => ({
      ledgerId: c.ledgerId,
      amountPaise: c.amountPaise,
      gstRateBp: c.gstRateBp || 0,
      taxableFlag: c.taxableFlag !== false
    })),
    billReferences: vch.billReferences?.map((b) => ({
      ledgerId: b.ledgerId, refType: b.refType, refName: b.refName, amountPaise: b.amountPaise, type: b.type, dueDate: b.dueDate
    })),
    costCentres: vch.costCentres?.map((cc) => ({
      entryIndex: cc.entryIndex, costCentreId: cc.costCentreId, amountPaise: cc.amountPaise
    })),
    tdsDeduction: vch.tdsDeduction,
    performedBy: 'User'
  });

  if (res && res.success === false) {
    throw new Error(res.error || 'Failed to post voucher to database.');
  }
  if (res?.voucherNumber) vch.voucherNumber = res.voucherNumber;
  if (res?.voucherId) vch.id = res.voucherId;

  if (vch.sourceVoucherId && vch.stockEntries?.length) {
    const qtyMilliMap: Record<string, number> = {};
    for (const se of vch.stockEntries) {
      qtyMilliMap[se.itemId] = (qtyMilliMap[se.itemId] || 0) + Math.round(se.qty * 1000);
    }
    try {
      await db().query('voucher:link', {
        fromVoucherId: vch.sourceVoucherId,
        toVoucherId: res?.voucherId || vch.id,
        qtyMilliMap,
        status: 'completed'
      });
    } catch {
      // Non-fatal if source voucher link already exists
    }
  }
}

export async function syncCancelVoucherToDb(voucherId: string, reason: string): Promise<void> {
  const res = await db().cancelVoucher(voucherId, reason, 'User');
  if (res && res.success === false) {
    throw new Error(res.error || 'Failed to cancel voucher in database.');
  }
}


export * from './dbMasterSync';
