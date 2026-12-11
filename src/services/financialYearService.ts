/**
 * LekhaPro: Frontend Financial Year Service
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';

export interface FinancialYear {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  status: 'open' | 'closed';
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PreCheckItem {
  code: 'DRAFTS' | 'NEGATIVE_STOCK' | 'SUSPENSE_BALANCE' | 'BANK_UNRECONCILED';
  title: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  message: string;
  count: number;
}

export interface YearEndCheckResult {
  canClose: boolean;
  checks: PreCheckItem[];
}

export interface CloseYearParams {
  currentFyId: string;
  nextFyId: string;
  nextFyLabel: string;
  nextFyStartDate: string;
  nextFyEndDate: string;
  capitalLedgerId?: string;
  userId?: string;
  reason?: string;
}

export async function fetchFinancialYears(): Promise<FinancialYear[]> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('fy:getAll');
      return res || [];
    } catch (err) {
      console.error('Failed to fetch financial years:', err);
      return [];
    }
  }
  return [];
}

export async function syncFinancialYears(): Promise<FinancialYear[]> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('fy:sync');
      return res || [];
    } catch (err) {
      console.error('Failed to sync financial years:', err);
      return await fetchFinancialYears();
    }
  }
  return [];
}

export async function splitCompanyBooks(params: {
  splitDate: string;
  capitalLedgerId?: string;
}): Promise<{
  archiveFilePath: string;
  activeFilePath: string;
  prunedFromActiveCount: number;
  prunedFromArchiveCount: number;
  carriedNetProfitPaise: number;
  stockItemsUpdated: number;
}> {
  const db = getDbBridge();
  if (!db?.splitCompany) {
    throw new Error('Split company requires the LekhaPro desktop runtime.');
  }
  const res = await db.splitCompany(params);
  if (!res?.success) {
    throw new Error(res?.error || 'Could not split company data.');
  }
  return res.data;
}

export async function fetchActiveFinancialYear(): Promise<FinancialYear | null> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('fy:getActive');
    } catch (err) {
      console.error('Failed to fetch active financial year:', err);
      return null;
    }
  }
  return null;
}

export async function preCheckYearEnd(fyId: string): Promise<YearEndCheckResult> {
  const db = getDbBridge();
  if (db) {
    return await db.query('fy:preCheck', { fyId });
  }
  return { canClose: true, checks: [] };
}

export async function executeYearEnd(params: CloseYearParams): Promise<{ success: boolean; nextFyId: string }> {
  const db = getDbBridge();
  if (db) {
    return await db.query('fy:close', params);
  }
  return { success: false, nextFyId: '' };
}

export async function reopenYear(params: { fyId: string; reason: string; userId?: string }): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    return await db.query('fy:reopen', params);
  }
  return false;
}
