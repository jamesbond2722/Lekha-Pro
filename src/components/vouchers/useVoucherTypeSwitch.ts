import type { VoucherType, StockEntry, VoucherEntry } from '../../types';
import { appConfirm } from '../../utils/appDialog';

interface SwitchVoucherTypeParams {
  nextType: VoucherType;
  stockEntries: StockEntry[];
  entries: VoucherEntry[];
  isDirty: boolean;
  updateDraft: (patch: Record<string, unknown>) => void;
}

/**
 * Phase 1B (F4.4 / F8.1):
 * Extracted from useVoucherForm.ts; replaces native native confirm with
 * themed appConfirm when switching away from an item-filled invoice draft.
 */
export async function executeVoucherTypeSwitch(params: SwitchVoucherTypeParams): Promise<void> {
  const { nextType, stockEntries, entries, isDirty, updateDraft } = params;
  const isAccountingNonPartyType = ['Payment', 'Receipt', 'Contra', 'Journal'].includes(nextType);
  const hasStockItems = stockEntries.some((se) => Boolean(se.itemId) || (se.amountPaise || 0) > 0);

  if (isAccountingNonPartyType && hasStockItems && isDirty) {
    const confirmed = await appConfirm(
      'Discard entered stock items and switch voucher type?',
      'Switch Voucher Type',
    );
    if (!confirmed) return;
  }

  const shouldClearStock = isAccountingNonPartyType && (hasStockItems || stockEntries.length > 0);
  const hasEnteredAmounts = entries.some((e) => (e.amountPaise || 0) > 0);

  updateDraft({
    activeType: nextType,
    voucherNumber: '',
    isDisplayMode: false,
    ...(isAccountingNonPartyType ? { partyLedgerId: '', salesLedgerId: '' } : {}),
    ...(shouldClearStock ? { stockEntries: [], additionalCharges: [], roundOffPaise: 0 } : {}),
    ...(nextType === 'Contra' || !hasEnteredAmounts || shouldClearStock
      ? {
          entries: [
            { id: 'row-dr-1', ledgerId: '', ledgerName: '', type: 'Dr', amountPaise: 0 },
            { id: 'row-cr-1', ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 0 },
          ],
        }
      : {}),
  });
}
