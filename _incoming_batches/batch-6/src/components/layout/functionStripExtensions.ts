/**
 * functionStripExtensions.ts
 * ---------------------------------------------------------------------------
 * Additional items for the right-side `FunctionStrip` that were missing on
 * Sales and Purchase vouchers (Screenshot 16).
 *
 * Batch 0's `functionStripItems.ts` returns per-voucher-type arrays. Batch 6
 * EXTENDS that (does not replace) by exporting two arrays that the merge
 * patch appends inside the existing switch.
 *
 * Every item here is a mode-bar / navigation entry â€” none mutate voucher
 * data. All are `tabIndex={-1}` when rendered by FunctionStrip (Batch 0
 * already applies that rule to every strip item).
 * ---------------------------------------------------------------------------
 */

export interface FunctionStripItem {
  id: string;
  label: string;
  shortcut?: string;
  /** Target view id â€” the strip dispatches this via setActiveView. */
  targetView: string;
  /** Which voucher context shows this item. */
  voucherType: 'Sales' | 'Purchase' | 'Credit Note' | 'Debit Note' | 'Contra' | 'Payment' | 'Receipt' | 'Journal';
}

/**
 * Items to APPEND to the Sales voucher strip. Should appear AFTER the
 * existing `F2 Date` / `F12 Configure` items but BEFORE any custom plugin
 * shortcuts.
 */
export const SALES_FUNCTION_STRIP_ITEMS: FunctionStripItem[] = [
  { id: 'strip.sales.contra',    label: 'Contra',     shortcut: 'F4',      targetView: 'contra',      voucherType: 'Sales' },
  { id: 'strip.sales.payment',   label: 'Payment',    shortcut: 'F5',      targetView: 'payment',     voucherType: 'Sales' },
  { id: 'strip.sales.receipt',   label: 'Receipt',    shortcut: 'F6',      targetView: 'receipt',     voucherType: 'Sales' },
  { id: 'strip.sales.journal',   label: 'Journal',    shortcut: 'F7',      targetView: 'journal',     voucherType: 'Sales' },
  { id: 'strip.sales.purchase',  label: 'Purchase',   shortcut: 'F9',      targetView: 'purchase',    voucherType: 'Sales' },
  { id: 'strip.sales.cn',        label: 'Credit Note',shortcut: 'Alt+F6',  targetView: 'credit-note', voucherType: 'Sales' },
  { id: 'strip.sales.dn',        label: 'Debit Note', shortcut: 'Alt+F5',  targetView: 'debit-note',  voucherType: 'Sales' },
];

/**
 * Mirror of SALES_FUNCTION_STRIP_ITEMS for the Purchase voucher. Same
 * ordering guarantee so the strip is consistent across both (Screenshot 16
 * complaint was Sales-only but the fix should be symmetric).
 */
export const PURCHASE_FUNCTION_STRIP_ITEMS: FunctionStripItem[] = [
  { id: 'strip.purchase.contra',    label: 'Contra',      shortcut: 'F4',      targetView: 'contra',      voucherType: 'Purchase' },
  { id: 'strip.purchase.payment',   label: 'Payment',     shortcut: 'F5',      targetView: 'payment',     voucherType: 'Purchase' },
  { id: 'strip.purchase.receipt',   label: 'Receipt',     shortcut: 'F6',      targetView: 'receipt',     voucherType: 'Purchase' },
  { id: 'strip.purchase.journal',   label: 'Journal',     shortcut: 'F7',      targetView: 'journal',     voucherType: 'Purchase' },
  { id: 'strip.purchase.sales',     label: 'Sales',       shortcut: 'F8',      targetView: 'sales',       voucherType: 'Purchase' },
  { id: 'strip.purchase.cn',        label: 'Credit Note', shortcut: 'Alt+F6',  targetView: 'credit-note', voucherType: 'Purchase' },
  { id: 'strip.purchase.dn',        label: 'Debit Note',  shortcut: 'Alt+F5',  targetView: 'debit-note',  voucherType: 'Purchase' },
];

/**
 * Returns the extension array for a given voucher type, or `[]` when the
 * voucher already had its full strip (Contra / Payment / Receipt / Journal /
 * Credit Note / Debit Note were already complete per the spec).
 */
export function getFunctionStripExtensions(voucherType: string): FunctionStripItem[] {
  if (voucherType === 'Sales') return SALES_FUNCTION_STRIP_ITEMS;
  if (voucherType === 'Purchase') return PURCHASE_FUNCTION_STRIP_ITEMS;
  return [];
}
