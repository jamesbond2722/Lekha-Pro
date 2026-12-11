import type { AccountGroup, Company, Godown, Ledger, StockCategory, StockGroup, StockItem, Unit, Voucher } from './index';

export interface PluginSettings {
  thermalReceipt: boolean;
  thermalPaperWidth: '58mm' | '80mm';
  whatsappShare: boolean;
  companyUpiId?: string;
  customWeightDimensions: boolean;
  eWayBillFields: boolean;
  multiCurrency: boolean;
  auditTrail: boolean;
  defaultVisualMode: boolean; // true = Guided / Simple Voucher Mode, false = Classic Dr/Cr Mode
  homeLayoutMode?: 'gateway' | 'dashboard';
  theme: 'tally' | 'modernDark' | 'cleanLight';
  autoNarration?: boolean;
  drCrLabelMode?: 'DrCr' | 'ByTo';
  defaultPrintFormat?: 'a4' | 'thermal';
  defaultRoundOffMethod?: 'nearest' | 'up' | 'down' | 'none';
  gstStatus?: 'regular' | 'composition' | 'unregistered';
  turnoverBand?: 'below_1cr' | '1cr_to_10cr' | 'above_10cr';
  tanNumber?: string;
  businessIndustry?: string;
  taxAuditPrevYear?: boolean;
  onboardingStatus?: 'pending' | 'done' | 'skipped';
  warnTdsBeforeSave?: boolean;
  showBankOnInvoice?: boolean;
  showGstBreakup?: boolean;
  warnNegativeBalance?: boolean;
  enforceCreditLimit?: boolean;
  blockCreditLimit?: boolean;
}

export const COMPANY_PREF_KEYS = [
  'gstStatus',
  'turnoverBand',
  'tanNumber',
  'businessIndustry',
  'companyUpiId',
  'defaultRoundOffMethod',
  'taxAuditPrevYear',
  'onboardingStatus',
  'warnTdsBeforeSave'
] as const;

export type CompanyPrefKey = (typeof COMPANY_PREF_KEYS)[number];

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
