import type { AppView } from '../types';

export interface OpenLedgerContext {
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
  ledgerName?: string;
  fromDate?: string;
  toDate?: string;
  trail?: string[];
  filters?: Record<string, unknown>;
}

/**
 * The ONE function every report, search result, dashboard widget, and voucher link
 * calls to open a ledger (Phase P3 / Rule R1).
 * Always opens in monthly-summary-first mode while remembering period & filters.
 */
export function openLedger(ledgerId: string, ctx: OpenLedgerContext): void {
  if (!ledgerId && !ctx.ledgerName) return;
  const title = ctx.ledgerName ? `Ledger: ${ctx.ledgerName}` : 'Ledger Statement';
  ctx.openTab('ledgerStatement', title, {
    ledgerId,
    ledgerName: ctx.ledgerName,
    initialViewMode: 'monthly',
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    trail: ctx.trail,
    filters: ctx.filters
  });
}
