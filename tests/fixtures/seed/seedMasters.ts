import { Company, AccountGroup, Unit, StockItem, PluginSettings } from '../../../src/types';

export const DEFAULT_COMPANY: Company = {
  id: 'comp_apex_demo',
  name: 'Apex Infotech Solutions Pvt Ltd',
  tradeName: 'Apex Tech & Hardware Solutions',
  gstin: '27AABCA1234F1Z5',
  state: 'Maharashtra',
  stateCode: '27',
  address: 'Plot 42, MIDC Industrial Area, Andheri East, Mumbai, Maharashtra - 400093',
  phone: '+91 98200 12345',
  email: 'accounts@apexsolutions.in',
  financialYearStart: '2024-04-01',
  financialYearEnd: '2025-03-31',
  booksBeginningFrom: '2024-04-01',
  baseCurrencySymbol: '₹',
  panNumber: 'AABCA1234F',
  bankName: 'HDFC Bank Ltd',
  bankAccountNumber: '50200012345678',
  bankIfsc: 'HDFC0000128',
  bankBranch: 'Andheri East, Mumbai'
};

export const DEFAULT_GROUPS: AccountGroup[] = [
  // Primary Groups
  { id: 'grp_capital', name: 'Capital Account', nature: 'Liability', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_loans_liab', name: 'Loans (Liability)', nature: 'Liability', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_curr_liab', name: 'Current Liabilities', nature: 'Liability', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_sundry_creditors', name: 'Sundry Creditors', parentGroupId: 'grp_curr_liab', nature: 'Liability', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_duties_taxes', name: 'Duties & Taxes', parentGroupId: 'grp_curr_liab', nature: 'Liability', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_fixed_assets', name: 'Fixed Assets', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_investments', name: 'Investments', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_curr_assets', name: 'Current Assets', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_sundry_debtors', name: 'Sundry Debtors', parentGroupId: 'grp_curr_assets', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_bank_accounts', name: 'Bank Accounts', parentGroupId: 'grp_curr_assets', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_cash_in_hand', name: 'Cash-in-Hand', parentGroupId: 'grp_curr_assets', nature: 'Asset', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_stock_in_hand', name: 'Stock-in-Hand', parentGroupId: 'grp_curr_assets', nature: 'Asset', affectsGrossProfit: true, isDefault: true },
  { id: 'grp_sales_accounts', name: 'Sales Accounts', nature: 'Income', affectsGrossProfit: true, isDefault: true },
  { id: 'grp_purchase_accounts', name: 'Purchase Accounts', nature: 'Expense', affectsGrossProfit: true, isDefault: true },
  { id: 'grp_direct_expenses', name: 'Direct Expenses', nature: 'Expense', affectsGrossProfit: true, isDefault: true },
  { id: 'grp_indirect_expenses', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false, isDefault: true },
  { id: 'grp_direct_incomes', name: 'Direct Incomes', nature: 'Income', affectsGrossProfit: true, isDefault: true },
  { id: 'grp_indirect_incomes', name: 'Indirect Incomes', nature: 'Income', affectsGrossProfit: false, isDefault: true },
];

export const DEFAULT_UNITS: Unit[] = [
  { id: 'unit_pcs', companyId: 'comp_apex_demo', name: 'Pieces', symbol: 'Pcs', formalName: 'PIECES', decimalPlaces: 0 },
  { id: 'unit_nos', companyId: 'comp_apex_demo', name: 'Numbers', symbol: 'Nos', formalName: 'NUMBERS', decimalPlaces: 0 },
  { id: 'unit_kgs', companyId: 'comp_apex_demo', name: 'Kilograms', symbol: 'Kgs', formalName: 'KILOGRAMS', decimalPlaces: 2 },
  { id: 'unit_box', companyId: 'comp_apex_demo', name: 'Boxes', symbol: 'Box', formalName: 'BOXES', decimalPlaces: 0 },
];

export const DEFAULT_STOCK_ITEMS: StockItem[] = [
  {
    id: 'item_monitor_dell',
    companyId: 'comp_apex_demo',
    name: 'Dell UltraSharp 24" IPS Monitor',
    alias: 'DELL-U2422H',
    unitId: 'unit_pcs',
    unitSymbol: 'Pcs',
    hsnCode: '8471',
    gstRatePercent: 18,
    openingQty: 25,
    openingRatePaise: 1200000,
    openingValuePaise: 30000000,
    currentQty: 25,
    standardPurchasePricePaise: 1200000,
    standardSellingPricePaise: 1549900,
    minStockLevel: 5
  },
  {
    id: 'item_mouse_logitech',
    companyId: 'comp_apex_demo',
    name: 'Logitech MX Master 3S Wireless Mouse',
    alias: 'LOGI-MX3S',
    unitId: 'unit_pcs',
    unitSymbol: 'Pcs',
    hsnCode: '8471',
    gstRatePercent: 18,
    openingQty: 40,
    openingRatePaise: 480000,
    openingValuePaise: 19200000,
    currentQty: 40,
    standardPurchasePricePaise: 480000,
    standardSellingPricePaise: 649900,
    minStockLevel: 8
  },
  {
    id: 'item_ssd_kingston',
    companyId: 'comp_apex_demo',
    name: 'Kingston 1TB NVMe PCIe 4.0 SSD',
    alias: 'KING-1TB-NVME',
    unitId: 'unit_pcs',
    unitSymbol: 'Pcs',
    hsnCode: '8473',
    gstRatePercent: 18,
    openingQty: 50,
    openingRatePaise: 420000,
    openingValuePaise: 21000000,
    currentQty: 50,
    standardPurchasePricePaise: 420000,
    standardSellingPricePaise: 579900,
    minStockLevel: 10
  },
  {
    id: 'item_cable_cat6',
    companyId: 'comp_apex_demo',
    name: 'D-Link Cat6 305M High-Speed LAN Cable Box',
    alias: 'DLINK-CAT6-305M',
    unitId: 'unit_box',
    unitSymbol: 'Box',
    hsnCode: '8544',
    gstRatePercent: 18,
    openingQty: 20,
    openingRatePaise: 320000,
    openingValuePaise: 6400000,
    currentQty: 20,
    standardPurchasePricePaise: 320000,
    standardSellingPricePaise: 435000,
    minStockLevel: 4
  },
  {
    id: 'item_chair_ergonomic',
    companyId: 'comp_apex_demo',
    name: 'Godrej Executive High-Back Mesh Ergonomic Chair',
    alias: 'GODREJ-CHAIR-EXEC',
    unitId: 'unit_nos',
    unitSymbol: 'Nos',
    hsnCode: '9401',
    gstRatePercent: 18,
    openingQty: 12,
    openingRatePaise: 750000,
    openingValuePaise: 9000000,
    currentQty: 12,
    standardPurchasePricePaise: 750000,
    standardSellingPricePaise: 1080000,
    minStockLevel: 2
  }
];

export const DEFAULT_PLUGIN_SETTINGS: PluginSettings = {
  thermalReceipt: true,
  thermalPaperWidth: '80mm',
  whatsappShare: true,
  customWeightDimensions: true,
  eWayBillFields: true,
  multiCurrency: false,
  auditTrail: true,
  defaultVisualMode: true,
  theme: 'tally'
};
