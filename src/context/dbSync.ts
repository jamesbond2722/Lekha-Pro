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

export async function syncLedgerToDb(ledger: Ledger): Promise<void> {
  const existing = await db().query('ledger:getById', { id: ledger.id });
  const queryName = existing ? 'ledger:update' : 'ledger:insert';

  await db().query(queryName, {
    id: ledger.id,
    name: ledger.name,
    local_name: ledger.localName || null,
    alias: ledger.alias,
    group_id: ledger.groupId,
    opening_balance_paise: ledger.openingBalancePaise,
    opening_balance_type: ledger.openingBalanceType,
    is_bank_or_cash: ledger.isBankOrCash ? 1 : 0,
    is_tax_ledger: ledger.isTaxLedger ? 1 : 0,
    tax_rate_percent: ledger.taxRatePercent || 0,
    gstin: ledger.gstin,
    state: ledger.state,
    state_code: ledger.stateCode,
    pan: (ledger as any).pan || (ledger.gstin ? ledger.gstin.slice(2, 12) : null),
    address: ledger.address,
    phone: ledger.phone,
    email: ledger.email,
    credit_period_days: ledger.creditPeriodDays || 0,
    credit_limit_paise: ledger.creditLimitPaise || 0,
    bank_account_no: ledger.bankAccountNo,
    bank_ifsc: ledger.bankIfsc,
    bank_name: ledger.bankName,
    bank_branch: ledger.bankBranch,
    fs_line_override: ledger.fsLineOverride,
    maturity: ledger.maturity || 'NA',
    msme_status: ledger.msmeStatus || 'NONE',
    udyam_no: ledger.udyamNo,
    partner_id: ledger.partnerId,
    partner_role: ledger.partnerRole || 'NONE',
    is_reserved: ledger.isReserved ? 1 : 0,
    is_active: 1
  });
}

export async function syncDeleteLedgerFromDb(id: string): Promise<void> {
  await db().query('ledger:delete', { id });
}

export async function syncDeleteGroupFromDb(id: string): Promise<void> {
  await db().query('group:delete', { id });
}

export async function syncStockItemToDb(item: StockItem): Promise<void> {
  const existing = await db().query('stock:getById', { id: item.id });
  const queryName = existing ? 'stock:update' : 'stock:insert';

  await db().query(queryName, {
    id: item.id,
    name: item.name,
    local_name: item.localName || null,
    alias: item.alias,
    stock_group_id: item.stockGroupId || null,
    stock_category_id: item.stockCategoryId || null,
    unit_id: item.unitId,
    hsn_code: item.hsnCode,
    gst_rate_percent: item.gstRatePercent,
    opening_qty_milli: item.openingQtyMilli ?? Math.round(item.openingQty * 1000),
    opening_rate_paise: item.openingRatePaise,
    opening_value_paise: item.openingValuePaise,
    min_stock_level_milli: item.minStockLevelMilli ?? Math.round((item.minStockLevel || 0) * 1000),
    standard_selling_rate_paise: item.standardSellingPricePaise,
    standard_purchase_rate_paise: item.standardPurchasePricePaise,
    mrp_paise: item.mrpPaise ?? 0,
    reorder_level_milli: item.reorderLevelMilli ?? 0,
    reorder_qty_milli: item.reorderQtyMilli ?? 0,
    min_order_qty_milli: item.minOrderQtyMilli ?? 0,
    valuation_method: item.valuationMethod || 'DEFAULT',
    alternate_unit_id: item.alternateUnitId || null,
    alternate_unit_conversion_factor: item.alternateUnitConversionFactor ?? null,
    track_batches: item.trackBatches ? 1 : 0,
    track_serials: item.trackSerials ? 1 : 0,
    track_expiry: item.trackExpiry ? 1 : 0,
    default_godown_id: item.defaultGodownId || null,
    barcode: item.barcode ?? null,
    is_active: 1
  });
}

export async function syncDeleteStockItemFromDb(id: string): Promise<void> {
  await db().query('stock:delete', { id });
}

export async function syncStockGroupToDb(group: StockGroup): Promise<void> {
  const existing = await db().query('stockGroup:getById', { id: group.id });
  const queryName = existing ? 'stockGroup:update' : 'stockGroup:insert';

  await db().query(queryName, {
    id: group.id,
    name: group.name,
    parent_group_id: group.parentGroupId || null
  });
}

export async function syncDeleteStockGroupFromDb(id: string): Promise<void> {
  await db().query('stockGroup:delete', { id });
}

export async function syncCategoryToDb(cat: StockCategory): Promise<void> {
  const existing = await db().query('category:getById', { id: cat.id });
  const queryName = existing ? 'category:update' : 'category:insert';
  await db().query(queryName, { id: cat.id, name: cat.name });
}

export async function syncDeleteCategoryFromDb(id: string): Promise<void> {
  await db().query('category:delete', { id });
}

export async function syncUnitToDb(unit: Unit): Promise<void> {
  const existing = await db().query('unit:getById', { id: unit.id });
  const queryName = existing ? 'unit:update' : 'unit:insert';
  await db().query(queryName, {
    id: unit.id,
    name: unit.name,
    symbol: unit.symbol,
    formal_name: unit.formalName,
    decimal_places: unit.decimalPlaces,
    is_compound: unit.isCompound ? 1 : 0,
    first_unit_id: unit.firstUnitId || null,
    conversion_factor: unit.conversionFactor || 1,
    second_unit_id: unit.secondUnitId || null
  });
}

export async function syncDeleteUnitFromDb(id: string): Promise<void> {
  await db().query('unit:delete', { id });
}

export async function syncGodownToDb(godown: Godown): Promise<void> {
  const existing = await db().query('godown:getById', { id: godown.id });
  const queryName = existing ? 'godown:update' : 'godown:insert';
  await db().query(queryName, {
    id: godown.id,
    name: godown.name,
    location: godown.location,
    is_default: godown.isDefault ? 1 : 0
  });
}

export async function syncDeleteGodownFromDb(id: string): Promise<void> {
  await db().query('godown:delete', { id });
}

export async function syncItemGodownBalances(itemId: string, balances: any[]): Promise<void> {
  await db().query('godown:saveOpeningBalances', { itemId, balances });
}

export async function syncCompanyToDb(comp: Company): Promise<void> {
  await db().query('company:saveSettings', {
    id: comp.id,
    company_name: comp.name,
    trade_name: comp.tradeName,
    gstin: comp.gstin,
    state: comp.state,
    state_code: comp.stateCode,
    pan_number: comp.panNumber,
    address: comp.address,
    phone: comp.phone,
    email: comp.email,
    financial_year_start: comp.financialYearStart,
    financial_year_end: comp.financialYearEnd,
    books_beginning_from: comp.booksBeginningFrom,
    base_currency_symbol: comp.baseCurrencySymbol
  });
}
