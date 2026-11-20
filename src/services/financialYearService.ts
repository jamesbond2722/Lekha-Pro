/**
 * LekhaPro: Frontend Financial Year Service
 * Rule: Strictly < 300 lines.
 */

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
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('fy:getAll');
      return res || [];
    } catch (err) {
      console.error('Failed to fetch financial years:', err);
      return [];
    }
  }
  return [];
}

export async function fetchActiveFinancialYear(): Promise<FinancialYear | null> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      return await win.db.query('fy:getActive');
    } catch (err) {
      console.error('Failed to fetch active financial year:', err);
      return null;
    }
  }
  return null;
}

export async function preCheckYearEnd(fyId: string): Promise<YearEndCheckResult> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('fy:preCheck', { fyId });
  }
  return { canClose: true, checks: [] };
}

export async function executeYearEnd(params: CloseYearParams): Promise<{ success: boolean; nextFyId: string }> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('fy:close', params);
  }
  return { success: false, nextFyId: '' };
}

export async function reopenYear(params: { fyId: string; reason: string; userId?: string }): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('fy:reopen', params);
  }
  return false;
}
