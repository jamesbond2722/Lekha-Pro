/**
 * src/shared/voucherTypeBadgeStyles.ts
 * ---------------------------------------------------------------------------
 * Semantic 5-theme-safe voucher type pill styles for Day Book & Registers.
 * Uses only LekhaPro semantic CSS variables / Tailwind tokens (zero raw hex).
 * ---------------------------------------------------------------------------
 */

export function getVoucherTypePillClasses(voucherType: string): string {
  const norm = (voucherType || '').trim().toLowerCase();
  if (norm === 'sales' || norm === 'pos invoice') {
    return 'bg-[var(--success-soft)] text-success border-success/30';
  }
  if (norm === 'purchase') {
    return 'bg-accent-soft text-accent border-accent/30';
  }
  if (norm === 'receipt' || norm === 'fee receipt') {
    return 'bg-mark-2-soft text-mark-2 border-mark-2/30';
  }
  if (norm === 'payment') {
    return 'bg-[var(--danger-soft)] text-danger border-danger/30';
  }
  if (norm === 'journal') {
    return 'bg-mark-4-soft text-mark-4 border-mark-4/30';
  }
  if (norm === 'contra') {
    return 'bg-[var(--warning-soft)] text-warning border-warning/30';
  }
  if (norm === 'credit note' || norm === 'debit note') {
    return 'bg-mark-3-soft text-mark-3 border-mark-3/30';
  }
  return 'bg-app text-fg border-line';
}
