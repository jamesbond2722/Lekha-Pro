export interface TallyParsedGroup {
  name: string;
  parent: string;
  isRevenue?: boolean;
  isDeemedPositive?: boolean;
  affectsGrossProfit?: boolean;
}

export interface TallyCompanyProfile {
  name?: string;
  mailingName?: string;
  gstin?: string;
  pan?: string;
  state?: string;
  pincode?: string;
  address?: string;
  phone?: string;
  email?: string;
  booksFrom?: string;
}

export interface TallyParsedUnit {
  symbol: string;
  formalName?: string;
  decimalPlaces: number;
}

export interface TallyParsedStockGroup {
  name: string;
  parent?: string;
}

export interface TallyParsedGodown {
  name: string;
}

export interface TallyParsedOpeningBillRef {
  refName: string;
  amountPaise: number;
  type: 'Dr' | 'Cr';
  billDate: string;
  dueDate?: string;
}

export interface TallyParsedLedger {
  name: string;
  alias?: string;
  parent: string;
  openingBalancePaise: number;
  openingBalanceType: 'Dr' | 'Cr';
  openingBillRefs?: TallyParsedOpeningBillRef[];
  rateBp?: number;
  gstin?: string;
  state?: string;
  city?: string;
  pincode?: string;
  address?: string;
  phone?: string;
  email?: string;
  pan?: string;
}

export interface TallyParsedGodownOpening {
  godownName: string;
  openingQtyMilli: number;
  openingRatePaise: number;
  openingValuePaise: number;
}

export interface TallyParsedStockItem {
  name: string;
  alias?: string;
  parentGroup?: string;
  unitSymbol: string;
  hsnCode: string;
  gstRatePercent: number;
  valuationMethod?: string;
  openingQtyMilli: number;
  openingRatePaise: number;
  openingValuePaise: number;
  godownOpenings?: TallyParsedGodownOpening[];
}

export function mapTallyCostingMethod(raw?: string | null): string | undefined {
  const lower = (raw || '').trim().toLowerCase();
  if (!lower) return undefined;
  if (lower.includes('zero')) return 'AT_ZERO_COST';
  if (lower.includes('std') || lower.includes('standard')) return 'STANDARD';
  if (lower.includes('last purchase')) return 'LAST_PURCHASE';
  if (lower.includes('lifo')) return 'LIFO';
  if (lower.includes('fifo')) return 'FIFO';
  if (lower.includes('avg') || lower.includes('average') || lower.includes('weighted')) return 'WEIGHTED_AVG';
  return undefined;
}

export interface TallyParsedBillRef {
  refName: string;
  refType: 'NewRef' | 'AgstRef' | 'Advance' | 'OnAccount';
  amountPaise: number;
  type: 'Dr' | 'Cr';
}

export interface TallyParsedVoucherEntry {
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
  billRefs?: TallyParsedBillRef[];
}

export interface TallyParsedInventoryEntry {
  itemName: string;
  godownName?: string;
  unitSymbol?: string;
  qtyMilli: number;
  ratePaise: number;
  amountPaise: number;
  gstRatePercent?: number;
  movementType?: 'IN' | 'OUT';
}

export interface TallyParsedVoucher {
  guid?: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  referenceNo?: string;
  partyLedgerName?: string;
  narration: string;
  isCancelled: boolean;
  isOptional?: boolean;
  isInterState: boolean;
  entries: TallyParsedVoucherEntry[];
  inventoryEntries: TallyParsedInventoryEntry[];
  totalAmountPaise: number;
  subtotalPaise?: number;
  cgstPaise?: number;
  sgstPaise?: number;
  igstPaise?: number;
  roundOffPaise?: number;
}

export interface TallyMonthCoverage {
  monthKey: string;
  label: string;
  voucherCount: number;
}

export interface TallyDetectedYear {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
  voucherCount: number;
}

export interface TallyParsedBundle {
  companyName?: string;
  companyProfile?: TallyCompanyProfile;
  booksFrom?: string;
  groups: TallyParsedGroup[];
  units: TallyParsedUnit[];
  stockGroups: TallyParsedStockGroup[];
  godowns: TallyParsedGodown[];
  ledgers: TallyParsedLedger[];
  stockItems: TallyParsedStockItem[];
  vouchers: TallyParsedVoucher[];
  detectedYears: TallyDetectedYear[];
  earliestVoucherDate?: string;
  latestVoucherDate?: string;
  unbalancedVouchers: Array<{ voucherNumber: string; date: string; drPaise: number; crPaise: number }>;
  missingLedgerRefs: string[];
  openingDrPaise?: number;
  openingCrPaise?: number;
  stockOpeningValuePaise?: number;
  monthlyCoverage?: TallyMonthCoverage[];
  warnings: string[];
  logs: string[];
}

export interface TallyImportOptions {
  openingFyStartDate: string;
  mode: 'running' | 'split';
  skipDuplicateVouchers: boolean;
  autoCreateMissingLedgers: boolean;
  selectedFyIds?: string[];
  companyAction?: 'create_new' | 'update_current' | 'keep_current';
  updateCompanyProfile?: boolean;
  mastersOnly?: boolean;
  groupOverrides?: Record<string, string>;
}

export interface TallyImportSummary {
  success: boolean;
  groupsCreated: number;
  unitsCreated: number;
  stockGroupsCreated: number;
  godownsCreated: number;
  stockItemsImported: number;
  ledgersImported: number;
  updatedLedgers?: number;
  vouchersImported: number;
  vouchersUpdated?: number;
  vouchersSkippedDuplicate: number;
  vouchersSkippedUnbalanced: number;
  detectedYears: string[];
  matchedPeriod?: { fromDate: string; toDate: string };
  monthlyCoverage?: TallyMonthCoverage[];
  openingReconciliation?: {
    openingDrPaise: number;
    openingCrPaise: number;
    openingDiffPaise: number;
    stockItemsOpeningPaise: number;
    stockLedgerOpeningPaise: number;
  };
  unmappedCount?: number;
  createdCompanyPath?: string;
  safetyBackupPath?: string;
  splitFiles?: Array<{ fyLabel: string; filePath: string }>;
  warnings: string[];
  error?: string;
}
