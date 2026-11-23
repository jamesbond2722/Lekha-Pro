import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  StockGroup,
  StockCategory,
  Godown,
  Unit,
  Voucher 
} from '../types';
import { DEFAULT_PLUGIN_SETTINGS } from '../config/defaults';
import { getDbBridge, requireDbBridge } from './dbBridge';

/**
 * Data access for the application shell.
 *
 * Hard rules enforced here:
 *  - No fabricated data. If the database cannot be read, we throw and the shell
 *    shows a red error screen. We never fall back to in-memory sample rows.
 *  - No localStorage (money is never stored in the browser).
 */

// In-memory cache of the data last loaded from SQLite (used for synchronous
// state initialisation only; it is never seed/sample data).
let inMemoryData: FullBackupData | null = null;

export function getEmptyBackupData(): FullBackupData {
  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: [],
    groups: [],
    stockGroups: [],
    categories: [],
    godowns: [],
    ledgers: [],
    units: [],
    stockItems: [],
    vouchers: [],
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    auditLogs: []
  };
}

export function getLekhaDb(): any {
  return getDbBridge();
}

/**
 * Synchronous initial state for React before the first database read.
 * It is always empty: the Welcome screen is shown until a company is opened.
 */
export function loadDataSync(): FullBackupData {
  return inMemoryData || getEmptyBackupData();
}

/**
 * Reads the whole open company through the narrow IPC queries.
 * Throws with the technical message if any read fails.
 */
export async function loadApplicationData(): Promise<FullBackupData> {
  const db = requireDbBridge();

  const defaultPathRes = await db.getDefaultCompanyPath();
  if (!defaultPathRes?.success) {
    throw new Error(defaultPathRes?.error || 'Could not determine which company file to open.');
  }

  // No company on disk yet: the Welcome screen is the correct state.
  if (!defaultPathRes.filePath) {
    const empty = getEmptyBackupData();
    inMemoryData = empty;
    return empty;
  }

  const openRes = await db.openCompany(defaultPathRes.filePath);
  if (!openRes?.success) {
    throw new Error(
      `Could not open the company file "${defaultPathRes.filePath}". ${openRes?.error || ''}`.trim()
    );
  }

  const settings = await db.query('company:getSettings');
  if (!settings) {
    throw new Error(
      `The company file "${defaultPathRes.filePath}" has no settings row. It may be damaged or not a LekhaPro file.`
    );
  }

  const groupsRaw = await db.query('group:getAll');
  const stockGroupsRaw = await db.query('stockGroup:getAll');
  const categoriesRaw = await db.query('category:getAll');
  const godownsRaw = await db.query('godown:getAll');
  const unitsRaw = await db.query('unit:getAll');
  const stockItemsRaw = await db.query('stock:getAll');
  const ledgersRaw = await db.query('ledger:getAll');
  const vouchersRaw = await db.query('voucher:getAll');
  const auditLogsRaw = await db.query('audit:getAll');

  const company: Company = {
    id: settings.id || 'comp_current',
    name: settings.company_name || 'Untitled Company',
    tradeName: settings.trade_name || undefined,
    gstin: settings.gstin || '',
    state: settings.state || '',
    stateCode: settings.state_code || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    financialYearStart: settings.financial_year_start || '',
    financialYearEnd: settings.financial_year_end || '',
    booksBeginningFrom: settings.books_beginning_from || '',
    baseCurrencySymbol: settings.base_currency_symbol || '₹',
    panNumber: settings.pan_number || '',
    filePath: defaultPathRes.filePath
  };

  const ledgers: Ledger[] = (ledgersRaw || []).map((l: any) => ({
    id: l.id,
    companyId: company.id,
    name: l.name,
    alias: l.alias || undefined,
    groupId: l.group_id,
    groupName: l.group_name || l.group_id,
    openingBalancePaise: l.opening_balance_paise || 0,
    openingBalanceType: l.opening_balance_type || 'Dr',
    isBankOrCash: Boolean(l.is_bank_or_cash),
    isTaxLedger: Boolean(l.is_tax_ledger),
    taxRatePercent: l.tax_rate_percent || 0,
    gstin: l.gstin || undefined,
    state: l.state || undefined,
    stateCode: l.state_code || undefined,
    address: l.address || undefined,
    phone: l.phone || undefined,
    email: l.email || undefined
  }));

  const stockGroups: StockGroup[] = (stockGroupsRaw || []).map((sg: any) => ({
    id: sg.id,
    name: sg.name,
    parentGroupId: sg.parent_group_id || null,
    parentGroupName: sg.parent_group_name || undefined,
    createdAt: sg.created_at
  }));

  const categories: StockCategory[] = (categoriesRaw || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    createdAt: c.created_at
  }));

  const godowns: Godown[] = (godownsRaw || []).map((g: any) => ({
    id: g.id,
    name: g.name,
    location: g.location || null,
    isDefault: Boolean(g.is_default),
    createdAt: g.created_at
  }));

  const units: Unit[] = (unitsRaw || []).map((u: any) => ({
    id: u.id,
    name: u.name,
    symbol: u.symbol,
    formalName: u.formal_name || u.formalName,
    decimalPlaces: u.decimal_places ?? u.decimalPlaces ?? 0,
    isCompound: Boolean(u.is_compound),
    firstUnitId: u.first_unit_id || null,
    firstUnitSymbol: u.first_unit_symbol || null,
    conversionFactor: u.conversion_factor || 1,
    secondUnitId: u.second_unit_id || null,
    secondUnitSymbol: u.second_unit_symbol || null
  }));

  const stockItems: StockItem[] = (stockItemsRaw || []).map((si: any) => ({
    id: si.id,
    companyId: company.id,
    name: si.name,
    alias: si.alias || undefined,
    stockGroupId: si.stock_group_id || null,
    stockGroupName: si.stock_group_name || undefined,
    stockCategoryId: si.stock_category_id || null,
    stockCategoryName: si.stock_category_name || undefined,
    unitId: si.unit_id,
    unitSymbol: si.unit_symbol || 'Pcs',
    hsnCode: si.hsn_code,
    gstRatePercent: si.gst_rate_percent || 0,
    openingQty: Math.round((si.opening_qty_milli || 0) / 1000),
    openingQtyMilli: si.opening_qty_milli || 0,
    openingRatePaise: si.opening_rate_paise || 0,
    openingValuePaise: si.opening_value_paise || 0,
    currentQty: Math.round((si.opening_qty_milli || 0) / 1000),
    currentQtyMilli: si.opening_qty_milli || 0,
    standardSellingPricePaise: si.standard_selling_rate_paise || 0,
    standardPurchasePricePaise: si.standard_purchase_rate_paise || 0,
    minStockLevel: Math.round((si.min_stock_level_milli || 0) / 1000),
    minStockLevelMilli: si.min_stock_level_milli || 0
  }));

  const vouchers: Voucher[] = (vouchersRaw || []).map((v: any) => ({
    id: v.id,
    companyId: company.id,
    voucherNumber: v.voucher_number,
    voucherType: v.voucher_type,
    date: v.date,
    referenceNo: v.reference_no || undefined,
    referenceDate: v.reference_date || undefined,
    partyLedgerId: v.party_ledger_id || undefined,
    isInterState: Boolean(v.is_interstate),
    narration: v.narration || undefined,
    subtotalPaise: v.subtotal_paise || 0,
    cgstTotalPaise: v.cgst_paise || 0,
    sgstTotalPaise: v.sgst_paise || 0,
    igstTotalPaise: v.igst_paise || 0,
    roundOffPaise: v.round_off_paise || 0,
    totalAmountPaise: v.total_paise || 0,
    entries: []
  }));

  let allCompanies: Company[] = [company];
  const listRes = await db.listCompanies();
  if (!listRes?.success) {
    throw new Error(listRes?.error || 'Could not list company files.');
  }
  const others = (listRes.companies || [])
    .filter((c: any) => c.filePath !== defaultPathRes.filePath)
    .map((c: any) => ({
      ...company,
      id: c.id,
      name: c.name,
      filePath: c.filePath,
      fileName: c.fileName
    }));
  allCompanies = [company, ...others];

  const result: FullBackupData = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: allCompanies,
    ledgers,
    groups: groupsRaw || [],
    stockGroups,
    categories,
    godowns,
    units,
    stockItems,
    vouchers,
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    auditLogs: (auditLogsRaw || []).map((a: any) => ({
      id: a.id,
      companyId: company.id,
      timestamp: a.created_at,
      action: a.action,
      entityType: a.entity_type,
      entityName: a.entity_id,
      details: a.details_json
    }))
  };

  inMemoryData = result;
  return result;
}

import { exportBackupFile, importBackupFile as parseBackupFile } from './backupFileHelper';
export { exportBackupFile };

export async function importBackupFile(file: File): Promise<FullBackupData> {
  const parsed = await parseBackupFile(file);
  inMemoryData = parsed;
  return parsed;
}
