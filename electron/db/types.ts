import type Database from 'better-sqlite3';

export type SqliteDatabase = Database.Database;

export interface CompanySettingsRecord {
  id: string;
  company_name: string;
  trade_name?: string | null;
  gstin?: string | null;
  state: string;
  state_code: string;
  city?: string | null;
  pincode?: string | null;
  pan_number?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  financial_year_start: string;
  financial_year_end: string;
  books_beginning_from: string;
  base_currency_symbol: string;
  default_valuation_method?: string | null;
  negative_stock_mode?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LedgerRecord {
  id: string;
  name: string;
  local_name?: string | null;
  alias?: string | null;
  group_id: string;
  opening_balance_paise: number;
  opening_balance_type: 'Dr' | 'Cr';
  is_bank_or_cash: number; // 0 or 1
  is_tax_ledger: number;    // 0 or 1
  tax_rate_percent?: number;
  rate_bp?: number; // Integer basis points (1 bp = 0.01%, 1800 bp = 18%)
  gstin?: string | null;
  state?: string | null;
  state_code?: string | null;
  city?: string | null;
  pincode?: string | null;
  pan?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  credit_period_days?: number;
  credit_limit_paise?: number;
  bank_account_no?: string | null;
  bank_ifsc?: string | null;
  bank_name?: string | null;
  bank_branch?: string | null;
  fs_line_override?: string | null;
  maturity?: string | null;
  msme_status?: string | null;
  udyam_no?: string | null;
  partner_id?: string | null;
  partner_role?: string | null;
  is_reserved?: number;
  is_active: number;
  created_at?: string;
  updated_at?: string;
}

export interface VoucherRecord {
  id: string;
  voucher_type_id: string;
  voucher_type: string;
  voucher_number: string;
  date: string;
  reference_no?: string | null;
  reference_date?: string | null;
  party_ledger_id?: string | null;
  is_interstate: number;
  narration?: string | null;
  subtotal_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  igst_paise: number;
  round_off_paise: number;
  total_paise: number;
  is_cancelled: number;
  cancelled_at?: string | null;
  cancelled_reason?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface VoucherEntryRecord {
  id: string;
  voucher_id: string;
  entry_index: number;
  ledger_id: string;
  type: 'Dr' | 'Cr';
  amount_paise: number;
  narration?: string | null;
}

export interface OpenCompanyResult {
  success: boolean;
  filePath: string;
  settings?: CompanySettingsRecord | null;
  version: number;
  error?: string;
}
