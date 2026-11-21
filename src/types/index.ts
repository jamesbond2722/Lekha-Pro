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
  | 'yearEndClosing';

export interface WorkspaceTab {
  id: string;
  title: string;
  view: AppView;
  closable: boolean;
  isPinned?: boolean;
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

export interface Unit {
  id: string;
  companyId?: string;
  name: string;       // e.g. "Pieces"
  symbol: string;     // e.g. "Pcs"
  formalName?: string; // e.g. "PIECES"
  decimalPlaces: number;
  isCompound?: boolean;
  firstUnitId?: string | null;
  firstUnitSymbol?: string | null;
  conversionFactor?: number;
  secondUnitId?: string | null;
  secondUnitSymbol?: string | null;
}

export interface StockCategory {
  id: string;
  name: string;
  createdAt?: string;
}

export interface Godown {
  id: string;
  name: string;
  location?: string | null;
  isDefault: boolean;
  createdAt?: string;
}

export interface ItemGodownBalance {
  godownId: string;
  godownName?: string;
  openingQtyMilli: number;
  openingRatePaise: number;
  openingValuePaise: number;
}

export interface StockGroup {
  id: string;
  name: string;
  parentGroupId?: string | null;
  parentGroupName?: string | null;
  createdAt?: string;
}

export interface StockItem {
  id: string;
  companyId: string;
  name: string;
  alias?: string;
  stockGroupId?: string | null;
  stockGroupName?: string | null;
  stockCategoryId?: string | null;
  stockCategoryName?: string | null;
  godownBalances?: ItemGodownBalance[];
  unitId: string;
  unitSymbol: string;
  hsnCode: string;
  gstRatePercent: number; // 0, 5, 12, 18, 28
  openingQty: number;
  openingQtyMilli?: number;
  openingRatePaise: number;
  openingValuePaise: number;
  currentQty: number;
  currentQtyMilli?: number;
  standardSellingPricePaise: number;
  standardPurchasePricePaise: number;
  minStockLevel?: number;
  minStockLevelMilli?: number;
}

export type VoucherType = 'Contra' | 'Payment' | 'Receipt' | 'Journal' | 'Sales' | 'Purchase';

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

export interface IndianStateInfo {
  code: string; // GST state code (e.g. "27")
  name: string; // "Maharashtra"
}

export const INDIAN_STATES: IndianStateInfo[] = [
  { code: '01', name: 'Jammu and Kashmir' }, { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' }, { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' }, { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' }, { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' }, { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' }, { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' }, { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' }, { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' }, { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' }, { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' }, { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' }, { code: '24', name: 'Gujarat' },
  { code: '27', name: 'Maharashtra' }, { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' }, { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' }, { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' }
];
