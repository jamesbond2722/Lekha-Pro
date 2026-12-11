import { getDbBridge } from './dbBridge';

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface RecurringVoucherItem {
  id: string;
  name: string;
  template_json: string;
  frequency: RecurringFrequency;
  next_date: string;
  auto_post: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export async function fetchRecurringVouchers(dueOnly = false, asOnDate?: string): Promise<RecurringVoucherItem[]> {
  const db = getDbBridge();
  if (!db) return [];
  return (await db.query('recurring:get', { dueOnly, asOnDate })) || [];
}

export async function saveRecurringVoucherTemplate(opts: {
  id?: string;
  name: string;
  templateJson: string;
  frequency: RecurringFrequency;
  nextDate: string;
  autoPost?: boolean;
  isActive?: boolean;
}): Promise<RecurringVoucherItem | null> {
  const db = getDbBridge();
  if (!db) return null;
  return await db.query('recurring:save', opts);
}

export async function postRecurringVoucherNow(
  id: string,
  postingDate?: string
): Promise<{ success: boolean; voucherId?: string; voucherNumber?: string; nextDate?: string; error?: string }> {
  const db = getDbBridge();
  if (!db) return { success: false, error: 'Database unavailable.' };
  return (await db.query('recurring:post', { id, postingDate })) || { success: false, error: 'Failed to post.' };
}

export async function deleteRecurringVoucherTemplate(id: string): Promise<{ deleted: boolean }> {
  const db = getDbBridge();
  if (!db) return { deleted: false };
  return (await db.query('recurring:delete', { id })) || { deleted: false };
}
