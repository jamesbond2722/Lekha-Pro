import { 
  Company, 
  AccountGroup, 
  Ledger, 
  Unit, 
  StockItem, 
  Voucher, 
  PluginSettings, 
  FullBackupData 
} from '../types';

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

export const DEFAULT_LEDGERS: Ledger[] = [
  // Cash & Bank
  {
    id: 'led_cash',
    companyId: 'comp_apex_demo',
    name: 'Cash',
    groupId: 'grp_cash_in_hand',
    groupName: 'Cash-in-Hand',
    openingBalancePaise: 8500000, // ₹85,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },
  {
    id: 'led_hdfc_bank',
    companyId: 'comp_apex_demo',
    name: 'HDFC Bank Current A/c',
    groupId: 'grp_bank_accounts',
    groupName: 'Bank Accounts',
    openingBalancePaise: 45000000, // ₹4,50,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },
  {
    id: 'led_sbi_bank',
    companyId: 'comp_apex_demo',
    name: 'State Bank of India A/c',
    groupId: 'grp_bank_accounts',
    groupName: 'Bank Accounts',
    openingBalancePaise: 17500000, // ₹1,75,000.00 Dr
    openingBalanceType: 'Dr',
    isBankOrCash: true
  },

  // Capital & Loans
  {
    id: 'led_capital_rajiv',
    companyId: 'comp_apex_demo',
    name: 'Capital Account - Rajiv Sharma',
    groupId: 'grp_capital',
    groupName: 'Capital Account',
    openingBalancePaise: 71000000, // ₹7,10,000.00 Cr
    openingBalanceType: 'Cr'
  },

  // GST Ledgers
  {
    id: 'led_cgst',
    companyId: 'comp_apex_demo',
    name: 'Central Tax (CGST)',
    alias: 'CGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 9
  },
  {
    id: 'led_sgst',
    companyId: 'comp_apex_demo',
    name: 'State Tax (SGST)',
    alias: 'SGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 9
  },
  {
    id: 'led_igst',
    companyId: 'comp_apex_demo',
    name: 'Integrated Tax (IGST)',
    alias: 'IGST',
    groupId: 'grp_duties_taxes',
    groupName: 'Duties & Taxes',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    isTaxLedger: true,
    taxRatePercent: 18
  },

  // Sales & Purchase
  {
    id: 'led_sales_local',
    companyId: 'comp_apex_demo',
    name: 'Sales Accounts - Local @ 18%',
    groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr'
  },
  {
    id: 'led_sales_interstate',
    companyId: 'comp_apex_demo',
    name: 'Sales Accounts - Interstate @ 18%',
    groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr'
  },
  {
    id: 'led_purchase_local',
    companyId: 'comp_apex_demo',
    name: 'Purchase Accounts - Local @ 18%',
    groupId: 'grp_purchase_accounts',
    groupName: 'Purchase Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_purchase_interstate',
    companyId: 'comp_apex_demo',
    name: 'Purchase Accounts - Interstate @ 18%',
    groupId: 'grp_purchase_accounts',
    groupName: 'Purchase Accounts',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },

  // Expenses
  {
    id: 'led_office_rent',
    companyId: 'comp_apex_demo',
    name: 'Office Rent & Maintenance',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_staff_salaries',
    companyId: 'comp_apex_demo',
    name: 'Staff Salaries & Benefits',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },
  {
    id: 'led_electricity',
    companyId: 'comp_apex_demo',
    name: 'Electricity & Internet Expenses',
    groupId: 'grp_indirect_expenses',
    groupName: 'Indirect Expenses',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr'
  },

  // Debtors (Customers)
  {
    id: 'led_debtor_sunrise',
    companyId: 'comp_apex_demo',
    name: 'Sunrise Electronics & Retail',
    groupId: 'grp_sundry_debtors',
    groupName: 'Sundry Debtors',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    gstin: '27AAACS8901D1Z1',
    state: 'Maharashtra',
    stateCode: '27',
    address: 'Shop 14, Galaxy Mall, Station Road, Thane (W), Maharashtra - 400601',
    phone: '+91 98334 55667',
    email: 'billing@sunriseelectronics.com'
  },
  {
    id: 'led_debtor_bangalore',
    companyId: 'comp_apex_demo',
    name: 'Bangalore Smart Systems Ltd',
    groupId: 'grp_sundry_debtors',
    groupName: 'Sundry Debtors',
    openingBalancePaise: 0,
    openingBalanceType: 'Dr',
    gstin: '29AAECB4512J1Z3',
    state: 'Karnataka',
    stateCode: '29',
    address: 'Block B, Electronic City Phase 1, Bangalore, Karnataka - 560100',
    phone: '+91 80 4112 9988',
    email: 'purchase@bangaloresmart.com'
  },

  // Creditors (Suppliers)
  {
    id: 'led_creditor_bharat',
    companyId: 'comp_apex_demo',
    name: 'Bharat Computer Distributing Co',
    groupId: 'grp_sundry_creditors',
    groupName: 'Sundry Creditors',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr',
    gstin: '27AABCB9988G1ZQ',
    state: 'Maharashtra',
    stateCode: '27',
    address: 'Lamington Road, Grant Road East, Mumbai, Maharashtra - 400007',
    phone: '+91 22 2387 1122',
    email: 'orders@bharatdistributors.in'
  },
  {
    id: 'led_creditor_dell_logistics',
    companyId: 'comp_apex_demo',
    name: 'Dell Global Logistics India',
    groupId: 'grp_sundry_creditors',
    groupName: 'Sundry Creditors',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr',
    gstin: '29AAACD3344K1ZR',
    state: 'Karnataka',
    stateCode: '29',
    address: 'Divyasree Greens, Koramangala Ring Road, Bangalore - 560071',
    phone: '+91 80 2500 0000',
    email: 'commercial@dell.co.in'
  }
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
    openingRatePaise: 1200000, // ₹12,000.00
    openingValuePaise: 30000000, // ₹3,00,000.00
    currentQty: 25,
    standardPurchasePricePaise: 1200000,
    standardSellingPricePaise: 1549900, // ₹15,499.00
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
    openingRatePaise: 480000, // ₹4,800.00
    openingValuePaise: 19200000, // ₹1,92,000.00
    currentQty: 40,
    standardPurchasePricePaise: 480000,
    standardSellingPricePaise: 649900, // ₹6,499.00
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
    openingRatePaise: 420000, // ₹4,200.00
    openingValuePaise: 21000000, // ₹2,10,000.00
    currentQty: 50,
    standardPurchasePricePaise: 420000,
    standardSellingPricePaise: 579900, // ₹5,799.00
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
    openingRatePaise: 320000, // ₹3,200.00
    openingValuePaise: 6400000, // ₹64,000.00
    currentQty: 20,
    standardPurchasePricePaise: 320000,
    standardSellingPricePaise: 435000, // ₹4,350.00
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
    openingRatePaise: 750000, // ₹7,500.00
    openingValuePaise: 9000000, // ₹90,000.00
    currentQty: 12,
    standardPurchasePricePaise: 750000,
    standardSellingPricePaise: 1080000, // ₹10,800.00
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

// Initial balanced sample transactions
export const DEFAULT_VOUCHERS: Voucher[] = [
  // 1. F8 Sales: Tax Invoice to Sunrise Electronics (Intra-State: CGST 9% + SGST 9%)
  // 5 Monitors @ 15,499 = 77,495.00
  // 10 Mice @ 6,499 = 64,990.00
  // Subtotal = 142,485.00 (14248500 paise)
  // CGST 9% = 12,823.65 (1282365 paise)
  // SGST 9% = 12,823.65 (1282365 paise)
  // Total = 168,132.30 (16813230 paise)
  {
    id: 'vch_sale_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'INV/24-25/001',
    voucherType: 'Sales',
    date: '2024-11-05',
    referenceNo: 'PO-SUN-108',
    referenceDate: '2024-11-04',
    partyLedgerId: 'led_debtor_sunrise',
    partyName: 'Sunrise Electronics & Retail',
    partyGstin: '27AAACS8901D1Z1',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    narration: 'Being goods sold on credit vide Tax Invoice #001 to Sunrise Electronics',
    stockEntries: [
      {
        id: 'se_1',
        itemId: 'item_monitor_dell',
        itemName: 'Dell UltraSharp 24" IPS Monitor',
        hsnCode: '8471',
        qty: 5,
        unitSymbol: 'Pcs',
        ratePaise: 1549900,
        amountPaise: 7749500,
        gstRatePercent: 18,
        cgstPaise: 697455,
        sgstPaise: 697455,
        igstPaise: 0,
        totalPaise: 9144410,
        weightKg: 24.5
      },
      {
        id: 'se_2',
        itemId: 'item_mouse_logitech',
        itemName: 'Logitech MX Master 3S Wireless Mouse',
        hsnCode: '8471',
        qty: 10,
        unitSymbol: 'Pcs',
        ratePaise: 649900,
        amountPaise: 6499000,
        gstRatePercent: 18,
        cgstPaise: 584910,
        sgstPaise: 584910,
        igstPaise: 0,
        totalPaise: 7668820,
        weightKg: 3.2
      }
    ],
    subtotalPaise: 14248500,
    cgstTotalPaise: 1282365,
    sgstTotalPaise: 1282365,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 16813230,
    entries: [
      {
        id: 've_1',
        ledgerId: 'led_debtor_sunrise',
        ledgerName: 'Sunrise Electronics & Retail',
        type: 'Dr',
        amountPaise: 16813230,
        narration: 'Invoice total debit'
      },
      {
        id: 've_2',
        ledgerId: 'led_sales_local',
        ledgerName: 'Sales Accounts - Local @ 18%',
        type: 'Cr',
        amountPaise: 14248500,
        narration: 'Taxable supply value'
      },
      {
        id: 've_3',
        ledgerId: 'led_cgst',
        ledgerName: 'Central Tax (CGST)',
        type: 'Cr',
        amountPaise: 1282365,
        narration: 'CGST 9% liability'
      },
      {
        id: 've_4',
        ledgerId: 'led_sgst',
        ledgerName: 'State Tax (SGST)',
        type: 'Cr',
        amountPaise: 1282365,
        narration: 'SGST 9% liability'
      }
    ],
    createdAt: '2024-11-05T10:30:00.000Z',
    updatedAt: '2024-11-05T10:30:00.000Z'
  },

  // 2. F8 Sales: Tax Invoice to Bangalore Smart Systems (Inter-State: IGST 18%)
  // 15 Kingston SSDs @ 5,799 = 86,985.00 (8698500 paise)
  // IGST 18% = 15,657.30 (1565730 paise)
  // Total = 102,642.30 (10264230 paise)
  {
    id: 'vch_sale_002',
    companyId: 'comp_apex_demo',
    voucherNumber: 'INV/24-25/002',
    voucherType: 'Sales',
    date: '2024-11-08',
    referenceNo: 'BSS-REQ-402',
    referenceDate: '2024-11-07',
    partyLedgerId: 'led_debtor_bangalore',
    partyName: 'Bangalore Smart Systems Ltd',
    partyGstin: '29AAECB4512J1Z3',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: true,
    narration: 'Interstate export of NVMe storage drives to Bangalore branch',
    stockEntries: [
      {
        id: 'se_3',
        itemId: 'item_ssd_kingston',
        itemName: 'Kingston 1TB NVMe PCIe 4.0 SSD',
        hsnCode: '8473',
        qty: 15,
        unitSymbol: 'Pcs',
        ratePaise: 579900,
        amountPaise: 8698500,
        gstRatePercent: 18,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 1565730,
        totalPaise: 10264230,
        weightKg: 1.5
      }
    ],
    subtotalPaise: 8698500,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 1565730,
    roundOffPaise: 0,
    totalAmountPaise: 10264230,
    entries: [
      {
        id: 've_5',
        ledgerId: 'led_debtor_bangalore',
        ledgerName: 'Bangalore Smart Systems Ltd',
        type: 'Dr',
        amountPaise: 10264230
      },
      {
        id: 've_6',
        ledgerId: 'led_sales_interstate',
        ledgerName: 'Sales Accounts - Interstate @ 18%',
        type: 'Cr',
        amountPaise: 8698500
      },
      {
        id: 've_7',
        ledgerId: 'led_igst',
        ledgerName: 'Integrated Tax (IGST)',
        type: 'Cr',
        amountPaise: 1565730
      }
    ],
    createdAt: '2024-11-08T14:15:00.000Z',
    updatedAt: '2024-11-08T14:15:00.000Z'
  },

  // 3. F9 Purchase: Inward supply from Bharat Computer Distributing
  // 10 Dell Monitors @ 12,000 = 1,20,000.00 (12000000 paise)
  // CGST 9% = 10,800.00 (1080000 paise)
  // SGST 9% = 10,800.00 (1080000 paise)
  // Total = 1,41,600.00 (14160000 paise)
  {
    id: 'vch_pur_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'PUR/24-25/001',
    voucherType: 'Purchase',
    date: '2024-11-10',
    referenceNo: 'BILL-BCD-9921',
    referenceDate: '2024-11-09',
    partyLedgerId: 'led_creditor_bharat',
    partyName: 'Bharat Computer Distributing Co',
    partyGstin: '27AABCB9988G1ZQ',
    partyState: 'Maharashtra',
    partyStateCode: '27',
    isInterState: false,
    narration: 'Stock replenishment for Dell Monitors from authorized Mumbai distributor',
    stockEntries: [
      {
        id: 'se_4',
        itemId: 'item_monitor_dell',
        itemName: 'Dell UltraSharp 24" IPS Monitor',
        hsnCode: '8471',
        qty: 10,
        unitSymbol: 'Pcs',
        ratePaise: 1200000,
        amountPaise: 12000000,
        gstRatePercent: 18,
        cgstPaise: 1080000,
        sgstPaise: 1080000,
        igstPaise: 0,
        totalPaise: 14160000
      }
    ],
    subtotalPaise: 12000000,
    cgstTotalPaise: 1080000,
    sgstTotalPaise: 1080000,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 14160000,
    entries: [
      {
        id: 've_8',
        ledgerId: 'led_purchase_local',
        ledgerName: 'Purchase Accounts - Local @ 18%',
        type: 'Dr',
        amountPaise: 12000000
      },
      {
        id: 've_9',
        ledgerId: 'led_cgst',
        ledgerName: 'Central Tax (CGST)',
        type: 'Dr',
        amountPaise: 1080000,
        narration: 'Input tax credit CGST'
      },
      {
        id: 've_10',
        ledgerId: 'led_sgst',
        ledgerName: 'State Tax (SGST)',
        type: 'Dr',
        amountPaise: 1080000,
        narration: 'Input tax credit SGST'
      },
      {
        id: 've_11',
        ledgerId: 'led_creditor_bharat',
        ledgerName: 'Bharat Computer Distributing Co',
        type: 'Cr',
        amountPaise: 14160000
      }
    ],
    createdAt: '2024-11-10T11:00:00.000Z',
    updatedAt: '2024-11-10T11:00:00.000Z'
  },

  // 4. F6 Receipt: Payment received from Sunrise Electronics via NEFT into HDFC Bank
  // Amount = ₹1,00,000.00 (10000000 paise)
  {
    id: 'vch_rec_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'REC/24-25/001',
    voucherType: 'Receipt',
    date: '2024-11-12',
    referenceNo: 'NEFT-AXIS-919293',
    partyLedgerId: 'led_debtor_sunrise',
    partyName: 'Sunrise Electronics & Retail',
    isInterState: false,
    narration: 'Received part payment towards INV/24-25/001 via HDFC NEFT credit',
    subtotalPaise: 10000000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 10000000,
    entries: [
      {
        id: 've_12',
        ledgerId: 'led_hdfc_bank',
        ledgerName: 'HDFC Bank Current A/c',
        type: 'Dr',
        amountPaise: 10000000
      },
      {
        id: 've_13',
        ledgerId: 'led_debtor_sunrise',
        ledgerName: 'Sunrise Electronics & Retail',
        type: 'Cr',
        amountPaise: 10000000
      }
    ],
    createdAt: '2024-11-12T16:20:00.000Z',
    updatedAt: '2024-11-12T16:20:00.000Z'
  },

  // 5. F5 Payment: Paid Office Rent via HDFC Bank
  // Amount = ₹35,000.00 (3500000 paise)
  {
    id: 'vch_pay_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'PAY/24-25/001',
    voucherType: 'Payment',
    date: '2024-11-14',
    referenceNo: 'CHQ-882104',
    isInterState: false,
    narration: 'Paid Office Rent for November 2024 via HDFC Bank Cheque #882104',
    subtotalPaise: 3500000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 3500000,
    entries: [
      {
        id: 've_14',
        ledgerId: 'led_office_rent',
        ledgerName: 'Office Rent & Maintenance',
        type: 'Dr',
        amountPaise: 3500000
      },
      {
        id: 've_15',
        ledgerId: 'led_hdfc_bank',
        ledgerName: 'HDFC Bank Current A/c',
        type: 'Cr',
        amountPaise: 3500000
      }
    ],
    createdAt: '2024-11-14T11:45:00.000Z',
    updatedAt: '2024-11-14T11:45:00.000Z'
  },

  // 6. F4 Contra: Cash withdrawal from SBI to Cash-in-Hand
  // Amount = ₹25,000.00 (2500000 paise)
  {
    id: 'vch_cnt_001',
    companyId: 'comp_apex_demo',
    voucherNumber: 'CNT/24-25/001',
    voucherType: 'Contra',
    date: '2024-11-15',
    referenceNo: 'SELF-ATM-4412',
    isInterState: false,
    narration: 'Cash withdrawn from SBI ATM for office petty cash float',
    subtotalPaise: 2500000,
    cgstTotalPaise: 0,
    sgstTotalPaise: 0,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 2500000,
    entries: [
      {
        id: 've_16',
        ledgerId: 'led_cash',
        ledgerName: 'Cash',
        type: 'Dr',
        amountPaise: 2500000
      },
      {
        id: 've_17',
        ledgerId: 'led_sbi_bank',
        ledgerName: 'State Bank of India A/c',
        type: 'Cr',
        amountPaise: 2500000
      }
    ],
    createdAt: '2024-11-15T15:10:00.000Z',
    updatedAt: '2024-11-15T15:10:00.000Z'
  }
];

export function getInitialBackupData(): FullBackupData {
  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: [DEFAULT_COMPANY],
    groups: DEFAULT_GROUPS,
    ledgers: DEFAULT_LEDGERS,
    units: DEFAULT_UNITS,
    stockItems: DEFAULT_STOCK_ITEMS,
    vouchers: DEFAULT_VOUCHERS,
    pluginSettings: DEFAULT_PLUGIN_SETTINGS,
    auditLogs: [
      {
        id: 'log_seed_1',
        companyId: DEFAULT_COMPANY.id,
        timestamp: new Date().toISOString(),
        action: 'CREATE',
        entityType: 'COMPANY',
        entityName: DEFAULT_COMPANY.name,
        details: 'Initial system seed with Indian Chart of Accounts and GST'
      }
    ]
  };
}
