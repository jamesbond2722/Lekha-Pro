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
import { getLekhaDb } from '../services/storage';

export async function syncVoucherToDb(vch: Voucher): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;

  const stockMovements = vch.stockEntries?.map((se) => ({
    itemId: se.itemId,
    movementType: (vch.voucherType === 'Purchase' ? 'IN' : 'OUT') as 'IN' | 'OUT',
    qtyMilli: Math.round(se.qty * 1000),
    ratePaise: se.ratePaise,
    amountPaise: se.amountPaise,
    discountPercent: se.discountPercent || 0,
    gstRatePercent: se.gstRatePercent,
    cgstPaise: se.cgstPaise,
    sgstPaise: se.sgstPaise,
    igstPaise: se.igstPaise,
    totalPaise: se.totalPaise
  }));

  const res = await db.postVoucher({
    id: vch.id,
    voucherTypeId: `vtype_${vch.voucherType.toLowerCase()}`,
    voucherType: vch.voucherType,
    voucherNumber: vch.voucherNumber,
    date: vch.date,
    referenceNo: vch.referenceNo,
    referenceDate: vch.referenceDate,
    partyLedgerId: vch.partyLedgerId,
    isInterState: vch.isInterState,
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
    performedBy: 'User'
  });

  if (res && res.success === false) {
    throw new Error(res.error || 'Failed to post voucher to database.');
  }
}

export async function syncCancelVoucherToDb(voucherId: string, reason: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  const res = await db.cancelVoucher(voucherId, reason, 'User');
  if (res && res.success === false) {
    throw new Error(res.error || 'Failed to cancel voucher in database.');
  }
}

export async function syncLedgerToDb(ledger: Ledger): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;

  const existing = await db.query('ledger:getById', { id: ledger.id });
  const queryName = existing ? 'ledger:update' : 'ledger:insert';

  await db.query(queryName, {
    id: ledger.id,
    name: ledger.name,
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
  const db = getLekhaDb();
  if (!db) return;
  await db.query('ledger:delete', { id });
}

export async function syncDeleteGroupFromDb(id: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('group:delete', { id });
}

export async function syncStockItemToDb(item: StockItem): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;

  const existing = await db.query('stock:getById', { id: item.id });
  const queryName = existing ? 'stock:update' : 'stock:insert';

  await db.query(queryName, {
    id: item.id,
    name: item.name,
    alias: item.alias,
    stock_group_id: item.stockGroupId || null,
    stock_category_id: item.stockCategoryId || null,
    unit_id: item.unitId,
    hsn_code: item.hsnCode,
    gst_rate_percent: item.gstRatePercent,
    opening_qty_milli: item.openingQtyMilli ?? Math.round(item.openingQty * 1000),
    opening_rate_paise: item.openingRatePaise,
    opening_value_paise: item.openingValuePaise,
    min_stock_level_milli: item.minStockLevelMilli ?? Math.round((item.minStockLevel || 10) * 1000),
    standard_selling_rate_paise: item.standardSellingPricePaise,
    standard_purchase_rate_paise: item.standardPurchasePricePaise,
    is_active: 1
  });
}

export async function syncDeleteStockItemFromDb(id: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('stock:delete', { id });
}

export async function syncStockGroupToDb(group: StockGroup): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;

  const existing = await db.query('stockGroup:getById', { id: group.id });
  const queryName = existing ? 'stockGroup:update' : 'stockGroup:insert';

  await db.query(queryName, {
    id: group.id,
    name: group.name,
    parent_group_id: group.parentGroupId || null
  });
}

export async function syncDeleteStockGroupFromDb(id: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('stockGroup:delete', { id });
}

export async function syncCategoryToDb(cat: StockCategory): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  const existing = await db.query('category:getById', { id: cat.id });
  const queryName = existing ? 'category:update' : 'category:insert';
  await db.query(queryName, { id: cat.id, name: cat.name });
}

export async function syncDeleteCategoryFromDb(id: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('category:delete', { id });
}

export async function syncUnitToDb(unit: Unit): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  const existing = await db.query('unit:getById', { id: unit.id });
  const queryName = existing ? 'unit:update' : 'unit:insert';
  await db.query(queryName, {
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
  const db = getLekhaDb();
  if (!db) return;
  await db.query('unit:delete', { id });
}

export async function syncGodownToDb(godown: Godown): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  const existing = await db.query('godown:getById', { id: godown.id });
  const queryName = existing ? 'godown:update' : 'godown:insert';
  await db.query(queryName, {
    id: godown.id,
    name: godown.name,
    location: godown.location,
    is_default: godown.isDefault ? 1 : 0
  });
}

export async function syncDeleteGodownFromDb(id: string): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('godown:delete', { id });
}

export async function syncItemGodownBalances(itemId: string, balances: any[]): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;
  await db.query('godown:saveOpeningBalances', { itemId, balances });
}

export async function syncCompanyToDb(comp: Company): Promise<void> {
  const db = getLekhaDb();
  if (!db) return;

  await db.query('company:saveSettings', {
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
