export type AccountingNature = 'Asset' | 'Liability' | 'Income' | 'Expense';

export type AppView = 
  | 'dashboard' 
  | 'vouchers' 
  | 'daybook' 
  | 'ledgerStatement'
  | 'trialBalance' 
  | 'pnl' 
  | 'balanceSheet' 
  | 'ratioAndCashFlow'
  | 'exceptionReports'
  | 'stockSummary' 
  | 'billsOutstanding'
  | 'gstSummary' 
  | 'masters' 
  | 'partners'
  | 'capitalNote'
  | 'xmlMigration' 
  | 'plugins'
  | 'configure'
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
  | 'institution'
  | 'scanBill'
  | 'voiceAssistant'
  | 'fixedAssetsSchedule'
  | 'statutoryUpdates'
  | 'blockedItcRegister'
  | 'yearEndPack'
  | 'proposedEntries'
  | 'reconciliationWorkbench';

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
  hasPassword?: boolean;
  passwordHint?: string | null;
  entityType?: string;
  businessType?: string;
  icaiLevel?: string;
  gstScheme?: string;
  pinCode?: string;
  currencySymbol?: string;
  defaultValuationMethod?: string;
  negativeStockMode?: string;
}

export interface AccountGroup {
  id: string;
  name: string;
  localName?: string;
  alias?: string;
  parentGroupId?: string;
  nature: AccountingNature;
  affectsGrossProfit: boolean;
  behavesLikeSubledger?: boolean;
  nettDebitCredit?: boolean;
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
  localName?: string;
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
  pan?: string;
  panStatus?: string;
  deducteeType?: 'individual' | 'huf' | 'company' | 'firm' | 'other';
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
  bankDate?: string;
}

export interface StockEntry {
  id: string;
  itemId: string;
  itemName: string;
  hsnCode: string;
  qty: number;
  qtyMilli?: number;
  freeQty?: number;
  freeQtyMilli?: number;
  unitSymbol: string;
  ratePaise: number;
  amountPaise: number; // qty * ratePaise
  discountPercent?: number;
  discountPaise?: number;
  gstRatePercent: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  godownId?: string;
  godownName?: string;
  movementType?: 'IN' | 'OUT';
  batchNo?: string;
  mfgDate?: string;
  expiryDate?: string;
  serialNos?: string[];
  isTaxInclusive?: boolean;
  inclusiveRatePaise?: number;
  // F11 Plugin fields:
  weightKg?: number;
  dimensions?: string;
}

export interface VoucherBillRef {
  id?: string;
  ledgerId?: string;
  refType: 'NewRef' | 'AgstRef' | 'Advance' | 'OnAccount';
  refName: string;
  amountPaise: number;
  type: 'Dr' | 'Cr';
  dueDate?: string;
}

export interface VoucherCharge {
  id: string;
  ledgerId: string;
  ledgerName?: string;
  amountPaise: number; // positive adds to invoice, negative deducts (discount)
  gstRateBp?: number;
  taxableFlag?: boolean;
  percentBp?: number;
  discountMode?: 'pre_tax_trade' | 'post_tax_cash';
}

export interface VoucherCostCentreAlloc {
  entryIndex: number;
  costCentreId: string;
  costCentreName?: string;
  amountPaise: number;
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
  sourceVoucherId?: string;
  isInterState: boolean;
  isTaxInclusive?: boolean;
  isReverseCharge?: boolean;
  narration: string;
  entries: VoucherEntry[];
  stockEntries?: StockEntry[];
  billReferences?: VoucherBillRef[];
  charges?: VoucherCharge[];
  costCentres?: VoucherCostCentreAlloc[];
  tdsDeduction?: {
    partyId: string;
    sectionCode: string;
    basePaise: number;
    rateBp: number;
    tdsPaise: number;
    certNo?: string;
  };
  roundOffMethod?: 'nearest' | 'up' | 'down' | 'none';
  roundOffLedgerId?: string;
  subtotalPaise: number;
  cgstTotalPaise: number;
  sgstTotalPaise: number;
  igstTotalPaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
  // F11 eWay bill & E-Invoice fields
  transporterId?: string;
  vehicleNumber?: string;
  distanceKm?: number; ewayBillNo?: string;
  ewayBillDate?: string;
  irn?: string;
  irnAckNo?: string;
  irnAckDate?: string;
  irnQrCode?: string;
  currencyCode?: string;
  exchangeRatePaise?: number;
  foreignTotalCents?: number;
  isOptional?: boolean;
  isPostDated?: boolean;
  instrumentType?: string;
  chequeNo?: string;
  chequeDate?: string;
  bankName?: string;
  acPayee?: boolean;
  isCancelled?: boolean;
  cancelledAt?: string;
  cancelledReason?: string;
  createdAt: string;
  updatedAt: string;
}

export * from './indianStates';
export * from './settingsAndBackupTypes';
