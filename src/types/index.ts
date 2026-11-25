export type AccountingNature = 'Asset' | 'Liability' | 'Income' | 'Expense';

export type AppView = 
  | 'dashboard' 
  | 'vouchers' 
  | 'daybook' 
  | 'trialBalance' 
  | 'pnl' 
  | 'balanceSheet' 
  | 'stockSummary' 
  | 'gstSummary' 
  | 'masters' 
  | 'partners'
  | 'capitalNote'
  | 'xmlMigration' 
  | 'plugins'
  | 'features'
  | 'editLog'
  | 'yearEndClosing'
  | 'universalReport'
  | 'systemCheck'
  | 'banking'
  | 'gstHub'
  | 'taxCenter'
  | 'backupRestore'
  | 'compliance'
  | 'inventoryHub'
  | 'institution';

export interface WorkspaceTab {
  id: string;
  title: string;
  view: AppView;
  closable: boolean;
  isPinned?: boolean;
  metadata?: {
    reportId?: string;
    params?: any;
    breadcrumb?: string[];
    [key: string]: any;
  };
}

export interface Company {
  id: string;
  name: string;
  tradeName?: string;
  gstin: string;
  state: string;
  stateCode: string; // e.g. "27" for Maharashtra
  address: string;
  phone: string;
  email: string;
  financialYearStart: string; // e.g. "2024-04-01"
  financialYearEnd: string;   // e.g. "2025-03-31"
  booksBeginningFrom: string; // e.g. "2024-04-01"
  baseCurrencySymbol: string; // "₹"
  panNumber: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  bankBranch?: string;
  filePath?: string;
  fileName?: string;
  /** False when the switcher could not read this company file. */
  readable?: boolean;
  entityType?: string;
  businessType?: string;
  icaiLevel?: string;
  gstScheme?: string;
  pinCode?: string;
  currencySymbol?: string;
}

export interface AccountGroup {
  id: string;
  name: string;
  parentGroupId?: string;
  nature: AccountingNature;
  affectsGrossProfit: boolean;
  isDefault?: boolean;
  isSystem?: boolean;
  isTemplate?: boolean;
  fsLineCode?: string | null;
  maturityClass?: string;
}

export interface Ledger {
  id: string;
  companyId: string;
  name: string;
  alias?: string;
  groupId: string;
  groupName?: string;
  openingBalancePaise: number; // Integer in Paise
  openingBalanceType: 'Dr' | 'Cr';
  gstin?: string;
  state?: string;
  stateCode?: string;
  address?: string;
  phone?: string;
  email?: string;
  creditPeriodDays?: number;
  creditLimitPaise?: number;
  bankAccountNo?: string;
  bankIfsc?: string;
  bankName?: string;
  bankBranch?: string;
  isTaxLedger?: boolean;
  taxRatePercent?: number; // 0, 5, 12, 18, 28
  isBankOrCash?: boolean;
  fsLineOverride?: string | null;
  maturity?: 'CURRENT' | 'NON_CURRENT' | 'NA';
  msmeStatus?: 'NONE' | 'MICRO' | 'SMALL' | 'MEDIUM';
  udyamNo?: string;
  partnerId?: string | null;
  partnerRole?: 'NONE' | 'CAPITAL' | 'CURRENT' | 'DRAWINGS' | 'INTEREST' | 'REMUNERATION' | 'LOAN';
  isReserved?: boolean;
}

import type { 
  Unit, 
  StockCategory, 
  Godown, 
  ItemGodownBalance, 
  StockGroup, 
  StockItem 
} from './inventoryTypes';

export type { 
  Unit, 
  StockCategory, 
  Godown, 
  ItemGodownBalance, 
  StockGroup, 
  StockItem 
};

export type VoucherType =
  | 'Contra' | 'Payment' | 'Receipt' | 'Journal' | 'Sales' | 'Purchase'
  | 'Debit Note' | 'Credit Note' | 'Memorandum' | 'Reversing Journal' | 'Optional'
  | 'Sales Return' | 'Purchase Return' | 'Stock Journal' | 'Physical Stock'
  | 'Delivery Note' | 'Receipt Note' | 'Rejections In' | 'Rejections Out'
  | 'Sales Order' | 'Purchase Order' | 'Proforma Invoice' | 'Quotation'
  | 'Delivery Challan' | 'Material In' | 'Material Out';

export interface VoucherEntry {
  id: string;
  ledgerId: string;
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
  narration?: string;
}

export interface StockEntry {
  id: string;
  itemId: string;
  itemName: string;
  hsnCode: string;
  qty: number;
  qtyMilli?: number;
  unitSymbol: string;
  ratePaise: number;
  amountPaise: number; // qty * ratePaise
  discountPercent?: number;
  gstRatePercent: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  // F11 Plugin fields:
  weightKg?: number;
  dimensions?: string;
}

export interface Voucher {
  id: string;
  companyId: string;
  voucherNumber: string;
  voucherType: VoucherType;
  date: string; // YYYY-MM-DD
  referenceNo?: string;
  referenceDate?: string;
  partyLedgerId?: string;
  partyName?: string;
  partyGstin?: string;
  partyState?: string;
  partyStateCode?: string;
  isInterState: boolean;
  narration: string;
  entries: VoucherEntry[];
  stockEntries?: StockEntry[];
  subtotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
  // F11 eWay bill fields
  transporterId?: string;
  vehicleNumber?: string;
  distanceKm?: number;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelledReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PluginSettings {
  thermalReceipt: boolean;
  thermalPaperWidth: '58mm' | '80mm';
  whatsappShare: boolean;
  customWeightDimensions: boolean;
  eWayBillFields: boolean;
  multiCurrency: boolean;
  auditTrail: boolean;
  defaultVisualMode: boolean; // true = Beginner Visual Mode, false = Tally Classic Mode
  theme: 'tally' | 'modernDark' | 'cleanLight';
}

export interface AuditLog {
  id: string;
  companyId: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'BACKUP' | 'RESTORE';
  entityType: 'VOUCHER' | 'LEDGER' | 'STOCK_ITEM' | 'COMPANY' | 'SYSTEM';
  entityName: string;
  details: string;
}

export interface FullBackupData {
  version: string;
  exportedAt: string;
  companies: Company[];
  groups: AccountGroup[];
  stockGroups?: StockGroup[];
  categories?: StockCategory[];
  godowns?: Godown[];
  ledgers: Ledger[];
  units: Unit[];
  stockItems: StockItem[];
  vouchers: Voucher[];
  pluginSettings: PluginSettings;
  auditLogs: AuditLog[];
}

export * from './indianStates';
