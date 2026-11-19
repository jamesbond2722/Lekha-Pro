import type Database from 'better-sqlite3';

export type SqliteDatabase = Database.Database;

export interface CompanySettingsRecord {
  id: string;
  company_name: string;
  trade_name?: string | null;
  gstin?: string | null;
  state: string;
  state_code: string;
  pan_number?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  financial_year_start: string;
  financial_year_end: string;
  books_beginning_from: string;
  base_currency_symbol: string;
  created_at?: string;
  updated_at?: string;
}

export interface LedgerRecord {
  id: string;
  name: string;
  alias?: string | null;
  group_id: string;
  opening_balance_paise: number;
  opening_balance_type: 'Dr' | 'Cr';
  is_bank_or_cash: number; // 0 or 1
  is_tax_ledger: number;    // 0 or 1
  tax_rate_percent?: number;
  gstin?: string | null;
  state?: string | null;
  state_code?: string | null;
  pan?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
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
