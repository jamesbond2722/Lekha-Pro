import type {
  AccountGroup,
  Company,
  Godown,
  Ledger,
  StockCategory,
  StockGroup,
  StockItem,
  Unit
} from '../types';

export function mapCompanyFromSettings(
  settings: any,
  profile: any,
  secInfo: any,
  targetPath: string
): Company {
  return {
    id: settings.id || 'comp_current',
    name: settings.company_name || 'Untitled Company',
    tradeName: settings.trade_name || undefined,
    gstin: settings.gstin || '',
    state: settings.state || '',
    stateCode: settings.state_code || '',
    city: settings.city || '',
    pinCode: settings.pincode || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    financialYearStart: settings.financial_year_start || '',
    financialYearEnd: settings.financial_year_end || '',
    booksBeginningFrom: settings.books_beginning_from || '',
    baseCurrencySymbol: settings.base_currency_symbol || '₹',
    panNumber: settings.pan_number || '',
    entityType: profile?.entityType || undefined,
    filePath: targetPath,
    hasPassword: Boolean(secInfo?.hasPassword),
    passwordHint: secInfo?.passwordHint || null,
    defaultValuationMethod: settings.default_valuation_method || 'FIFO',
    negativeStockMode: settings.negative_stock_mode || 'WARN'
  };
}

export function mapMasterRows(params: {
  companyId: string;
  groupsRaw: any[];
  ledgersRaw: any[];
  stockGroupsRaw: any[];
  categoriesRaw: any[];
  godownsRaw: any[];
  unitsRaw: any[];
  stockItemsRaw: any[];
}) {
  const groups: AccountGroup[] = (params.groupsRaw || []).map((g: any) => ({
    ...g,
    localName: g.local_name ?? g.localName ?? undefined,
    alias: g.alias ?? undefined,
    parentGroupId: g.parentGroupId !== undefined ? g.parentGroupId : g.parent_group_id ?? null,
    affectsGrossProfit:
      g.affectsGrossProfit !== undefined ? Boolean(g.affectsGrossProfit) : Boolean(g.affects_gross_profit),
    behavesLikeSubledger:
      g.behavesLikeSubledger !== undefined ? Boolean(g.behavesLikeSubledger) : Boolean(g.behaves_like_subledger),
    nettDebitCredit:
      g.nettDebitCredit !== undefined ? Boolean(g.nettDebitCredit) : Boolean(g.nett_debit_credit),
    isDefault: g.isDefault !== undefined ? Boolean(g.isDefault) : Boolean(g.is_default),
    isSystem: g.isSystem !== undefined ? Boolean(g.isSystem) : Boolean(g.is_system),
    fsLineCode: g.fsLineCode !== undefined ? g.fsLineCode : g.fs_line_code ?? null,
    maturityClass: g.maturityClass || g.maturity_class || 'NA'
  }));

  const groupNameById = new Map(groups.map((g) => [g.id, g.name]));
  const ledgers: Ledger[] = (params.ledgersRaw || []).map((l: any) => ({
    id: l.id,
    companyId: params.companyId,
    name: l.name,
    localName: l.local_name || undefined,
    alias: l.alias || undefined,
    groupId: l.group_id,
    groupName: l.group_name || groupNameById.get(l.group_id) || undefined,
    openingBalancePaise: l.opening_balance_paise || 0,
    openingBalanceType: l.opening_balance_type || 'Dr',
    isBankOrCash: Boolean(l.is_bank_or_cash),
    isTaxLedger: Boolean(l.is_tax_ledger),
    taxRatePercent: l.tax_rate_percent || 0,
    gstin: l.gstin || undefined,
    state: l.state || undefined,
    stateCode: l.state_code || undefined,
    city: l.city || undefined,
    pinCode: l.pincode || undefined,
    address: l.address || undefined,
    phone: l.phone || undefined,
    email: l.email || undefined,
    pan: l.pan || undefined,
    panStatus: l.pan_status || undefined,
    deducteeType: l.deductee_type || undefined
  }));

  const stockGroups: StockGroup[] = (params.stockGroupsRaw || []).map((sg: any) => ({
    id: sg.id,
    name: sg.name,
    localName: sg.local_name || undefined,
    parentGroupId: sg.parent_group_id || null,
    parentGroupName: sg.parent_group_name || undefined,
    createdAt: sg.created_at
  }));

  const categories: StockCategory[] = (params.categoriesRaw || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    createdAt: c.created_at
  }));

  const godowns: Godown[] = (params.godownsRaw || []).map((g: any) => ({
    id: g.id,
    name: g.name,
    localName: g.local_name || undefined,
    location: g.location || null,
    isDefault: Boolean(g.is_default),
    createdAt: g.created_at
  }));

  const units: Unit[] = (params.unitsRaw || []).map((u: any) => ({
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

  const stockItems: StockItem[] = (params.stockItemsRaw || []).map((si: any) => ({
    id: si.id,
    companyId: params.companyId,
    name: si.name,
    localName: si.local_name || undefined,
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
    mrpPaise: si.mrp_paise || 0,
    minStockLevel: Math.round((si.min_stock_level_milli || 0) / 1000),
    minStockLevelMilli: si.min_stock_level_milli || 0,
    reorderLevelMilli: si.reorder_level_milli || 0,
    reorderQtyMilli: si.reorder_qty_milli || 0,
    minOrderQtyMilli: si.min_order_qty_milli || 0,
    valuationMethod: si.valuation_method || 'DEFAULT',
    alternateUnitId: si.alternate_unit_id || null,
    alternateUnitSymbol: si.alternate_unit_symbol || null,
    alternateUnitConversionFactor: si.alternate_unit_conversion_factor ?? null,
    trackBatches: Boolean(si.track_batches),
    trackSerials: Boolean(si.track_serials),
    trackExpiry: Boolean(si.track_expiry),
    defaultGodownId: si.default_godown_id || null,
    barcode: si.barcode || null
  }));

  return { groups, ledgers, stockGroups, categories, godowns, units, stockItems };
}
