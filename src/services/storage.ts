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
import { DEFAULT_COMPANY, DEFAULT_GROUPS, DEFAULT_UNITS, DEFAULT_PLUGIN_SETTINGS } from './seedMasters';
import { seedSqliteDatabaseIfEmpty } from './sqliteSeeder';
import { getInitialBackupData } from './seedData';

export { seedSqliteDatabaseIfEmpty };

// In-memory memory-only cache (Strictly NO localStorage as per Rule 8)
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
    pluginSettings: {
      thermalReceipt: true,
      thermalPaperWidth: '80mm',
      whatsappShare: true,
      customWeightDimensions: true,
      eWayBillFields: true,
      multiCurrency: false,
      auditTrail: true,
      defaultVisualMode: true,
      theme: 'tally'
    },
    auditLogs: []
  };
}

export function getLekhaDb(): any {
  if (typeof window !== 'undefined' && (window as any).lekhaDb) {
    return (window as any).lekhaDb;
  }
  return null;
}

// Synchronous initial loader for React state initialization
export function loadDataSync(): FullBackupData {
  if (inMemoryData) return inMemoryData;
  inMemoryData = getEmptyBackupData();
  return inMemoryData;
}

export function saveDataSync(data: FullBackupData): void {
  inMemoryData = data;
}

/**
 * Loads entire application data directly from SQLite database via IPC
 */
export async function loadApplicationData(): Promise<FullBackupData> {
  const db = getLekhaDb();
  if (!db) {
    if (typeof window !== 'undefined' && (window as any).electronAPI?.isElectron) {
      throw new Error('Database IPC bridge is not connected in Electron.');
    }
    // Memory-only fallback for browser testing
    return loadDataSync();
  }

  try {
    // Ensure company file is open
    const defaultPathRes = await db.getDefaultCompanyPath();
    if (!defaultPathRes?.success || !defaultPathRes?.filePath) {
      return getEmptyBackupData();
    }

    await db.openCompany(defaultPathRes.filePath);

    // Fetch live tables from SQLite
    const settings = await db.query('company:getSettings');
    if (!settings) {
      return getEmptyBackupData();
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

    // Map company
    const company: Company = settings
      ? {
          id: settings.id || 'comp_current',
          name: settings.company_name || 'My Company',
          tradeName: settings.trade_name || undefined,
          gstin: settings.gstin || '',
          state: settings.state || 'Maharashtra',
          stateCode: settings.state_code || '27',
          address: settings.address || '',
          phone: settings.phone || '',
          email: settings.email || '',
          financialYearStart: settings.financial_year_start || '2026-04-01',
          financialYearEnd: settings.financial_year_end || '2027-03-31',
          booksBeginningFrom: settings.books_beginning_from || '2026-04-01',
          baseCurrencySymbol: settings.base_currency_symbol || '₹',
          panNumber: settings.pan_number || '',
          filePath: defaultPathRes.filePath
        }
      : DEFAULT_COMPANY;

    // Map ledgers
    const ledgers: Ledger[] = (ledgersRaw || []).map((l: any) => ({
      id: l.id,
      companyId: company.id,
      name: l.name,
      alias: l.alias || undefined,
      groupId: l.group_id,
      groupName: l.group_id,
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

    // Map stock groups, categories, and godowns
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

    const units: Unit[] = (unitsRaw || DEFAULT_UNITS).map((u: any) => ({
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

    // Map stock items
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
      gstRatePercent: si.gst_rate_percent || 18,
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

    // Map vouchers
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
    try {
      const listRes = await db.listCompanies();
      if (listRes?.success && Array.isArray(listRes.companies)) {
        const others = listRes.companies
          .filter((c: any) => c.filePath !== defaultPathRes.filePath)
          .map((c: any) => ({
            ...company,
            id: c.id,
            name: c.name,
            filePath: c.filePath,
            fileName: c.fileName
          }));
        allCompanies = [company, ...others];
      }
    } catch {}

    const result: FullBackupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      companies: allCompanies,
      ledgers,
      groups: groupsRaw || DEFAULT_GROUPS,
      stockGroups,
      categories,
      godowns,
      units,
      stockItems,
      vouchers,
      pluginSettings: DEFAULT_PLUGIN_SETTINGS,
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
  } catch (err) {
    console.error('Failed to load application data from SQLite:', err);
    return loadDataSync();
  }
}

import { exportBackupFile, importBackupFile as parseBackupFile } from './backupFileHelper';
export { exportBackupFile };

export async function saveApplicationData(data: FullBackupData): Promise<void> {
  inMemoryData = data;
}

export async function importBackupFile(file: File): Promise<FullBackupData> {
  const parsed = await parseBackupFile(file);
  inMemoryData = parsed;
  return parsed;
}

export async function resetDatabaseToDemo(): Promise<FullBackupData> {
  const initial = getInitialBackupData();
  inMemoryData = initial;
  return initial;
}
