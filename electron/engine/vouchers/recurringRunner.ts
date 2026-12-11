import type { SqliteDatabase } from '../../db/types';
import { postVoucher } from '../postVoucher';
import type { PostVoucherInput } from '../types';

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

/**
 * Advances an ISO date (YYYY-MM-DD) cleanly by one recurring period using UTC calendar math.
 */
export function advanceRecurringDate(dateIso: string, frequency: RecurringFrequency): string {
  const parts = dateIso.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    throw new Error(`Invalid ISO date "${dateIso}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, m - 1, d));

  if (frequency === 'daily') dt.setUTCDate(dt.getUTCDate() + 1);
  else if (frequency === 'weekly') dt.setUTCDate(dt.getUTCDate() + 7);
  else if (frequency === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (frequency === 'quarterly') dt.setUTCMonth(dt.getUTCMonth() + 3);
  else if (frequency === 'yearly') dt.setUTCFullYear(dt.getUTCFullYear() + 1);

  return dt.toISOString().slice(0, 10);
}

/**
 * Atomically posts a scheduled recurring voucher template and advances its next_date.
 */
export function postRecurringVoucher(
  db: SqliteDatabase,
  opts: { id: string; postingDate?: string; performedBy?: string }
): { success: boolean; voucherId?: string; voucherNumber?: string; nextDate?: string; error?: string } {
  const rec = db.prepare('SELECT * FROM recurring_vouchers WHERE id = ?').get(opts.id) as any;
  if (!rec) return { success: false, error: `Recurring template "${opts.id}" not found.` };

  let template: Partial<PostVoucherInput>;
  try {
    template = JSON.parse(rec.template_json || '{}');
  } catch {
    return { success: false, error: 'Recurring voucher template data is invalid.' };
  }

  const useDate = opts.postingDate || rec.next_date || new Date().toISOString().slice(0, 10);
  const runTx = db.transaction(() => {
    const voucherRes = postVoucher(db, {
      voucherTypeId: template.voucherTypeId || `vtype_${String(template.voucherType || 'Journal').toLowerCase().replace(/\s+/g, '_')}`,
      voucherType: template.voucherType || 'Journal',
      date: useDate,
      referenceNo: template.referenceNo,
      partyLedgerId: template.partyLedgerId,
      isInterState: template.isInterState,
      isRcm: template.isRcm,
      isTaxInclusive: template.isTaxInclusive,
      narration: template.narration ? `${template.narration} [Recurring: ${rec.name}]` : `Recurring entry: ${rec.name}`,
      subtotalPaise: template.subtotalPaise,
      cgstPaise: template.cgstPaise,
      sgstPaise: template.sgstPaise,
      igstPaise: template.igstPaise,
      roundOffPaise: template.roundOffPaise,
      totalPaise: template.totalPaise,
      entries: template.entries || [],
      stockMovements: template.stockMovements,
      charges: template.charges,
      costCentres: template.costCentres,
      instrumentType: template.instrumentType,
      performedBy: opts.performedBy || 'User'
    });

    if (!voucherRes.success) {
      throw new Error(voucherRes.error || 'Failed to post recurring voucher.');
    }

    const nextDate = advanceRecurringDate(useDate, rec.frequency as RecurringFrequency);
    db.prepare(`
      UPDATE recurring_vouchers SET next_date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(nextDate, opts.id);

    return {
      success: true,
      voucherId: voucherRes.voucherId,
      voucherNumber: voucherRes.voucherNumber,
      nextDate
    };
  });

  try {
    return runTx();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to post recurring voucher.' };
  }
}

export function deleteRecurringVoucher(db: SqliteDatabase, id: string): { deleted: boolean } {
  const res = db.prepare('DELETE FROM recurring_vouchers WHERE id = ?').run(id);
  return { deleted: res.changes > 0 };
}
