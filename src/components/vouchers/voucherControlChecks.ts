import { useState } from 'react';
import type { AccountGroup, Ledger, StockEntry, VoucherEntry, VoucherType } from '../../types';
import { checkCreditLimit, checkNegativeCash, checkNegativeStock } from '../../services/voucherExtrasService';
import { formatPaise } from '../../utils/formatters';

export interface VoucherControlIssue {
  kind: 'NEGATIVE_CASH' | 'NEGATIVE_STOCK' | 'CREDIT_LIMIT';
  title: string;
  detail: string;
  blocking: boolean;
}

export async function runVoucherControlChecks(opts: {
  activeType: VoucherType;
  isOptional: boolean;
  partyLedgerId: string;
  entries: VoucherEntry[];
  stockEntries: StockEntry[];
  totalAmountPaise: number;
  ledgers: Ledger[];
  groups: AccountGroup[];
  warnNegativeBalance: boolean;
  negativeStockMode?: string;
  enforceCreditLimit: boolean;
  blockCreditLimit: boolean;
}): Promise<VoucherControlIssue[]> {
  if (opts.isOptional) return [];
  const issues: VoucherControlIssue[] = [];

  const gMap = new Map(opts.groups.map((g) => [g.id, g]));
  const isCashGroup = (groupId?: string | null): boolean => {
    const seen = new Set<string>();
    let cur = groupId || undefined;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const g = gMap.get(cur);
      if (!g) break;
      const gn = g.name.toLowerCase();
      if (gn.includes('cash') && !gn.includes('bank')) return true;
      if (g.fsLineCode === 'CASH') return true;
      cur = g.parentGroupId;
    }
    return false;
  };

  if (opts.warnNegativeBalance) {
    for (const entry of opts.entries) {
      if (entry.type !== 'Cr' || !entry.ledgerId || entry.amountPaise <= 0) continue;
      const ledger = opts.ledgers.find((l) => l.id === entry.ledgerId);
      const grpName = (ledger?.groupName || '').toLowerCase();
      const isCash =
        isCashGroup(ledger?.groupId) ||
        (grpName.includes('cash') && !grpName.includes('bank'));
      if (!isCash) continue;

      const res = await checkNegativeCash(entry.ledgerId, entry.amountPaise);
      if (res.willBeNegative) {
        issues.push({
          kind: 'NEGATIVE_CASH',
          title: `Negative Cash Balance: ${ledger?.name || entry.ledgerName}`,
          detail: `Available balance is ${formatPaise(res.currentBalancePaise)}, but this voucher withdraws ${formatPaise(entry.amountPaise)}.`,
          blocking: false
        });
      }
    }

    const negMode = opts.negativeStockMode || 'WARN';
    const isOutgoingStock = opts.activeType === 'Sales' || opts.activeType === 'Delivery Note' || opts.activeType === 'Rejections Out';
    if (isOutgoingStock && negMode !== 'ALLOW') {
      for (const se of opts.stockEntries) {
        const qtyMilli = se.qtyMilli ?? Math.round((se.qty || 0) * 1000);
        if (!se.itemId || qtyMilli <= 0) continue;
        const res = await checkNegativeStock(se.itemId, qtyMilli, se.godownId);
        if (res.willBeNegative) {
          issues.push({
            kind: 'NEGATIVE_STOCK',
            title: `Negative Stock: ${se.itemName}`,
            detail: `Current stock is ${(res.currentStockMilli / 1000).toFixed(2)} ${se.unitSymbol || 'Nos'}, issuing ${(qtyMilli / 1000).toFixed(2)}.`,
            blocking: negMode === 'BLOCK'
          });
        }
      }
    }
  }

  const isCreditSale = opts.activeType === 'Sales' || opts.activeType === 'Delivery Note';
  if (opts.enforceCreditLimit && isCreditSale && opts.partyLedgerId && opts.totalAmountPaise > 0) {
    const res = await checkCreditLimit(opts.partyLedgerId, opts.totalAmountPaise);
    if (res.creditLimitExceeded) {
      const party = opts.ledgers.find((l) => l.id === opts.partyLedgerId);
      issues.push({
        kind: 'CREDIT_LIMIT',
        title: `Credit Limit Exceeded: ${party?.name || 'Party'}`,
        detail: `Configured limit is ${formatPaise(res.creditLimitPaise)}${res.currentDuesPaise ? ` (current dues ${formatPaise(res.currentDuesPaise)})` : ''}; this bill adds ${formatPaise(opts.totalAmountPaise)}.`,
        blocking: opts.blockCreditLimit
      });
    }
  }

  return issues;
}

export function useVoucherControls() {
  const [pendingControlIssues, setPendingControlIssues] = useState<VoucherControlIssue[]>([]);
  const [pendingSaveAction, setPendingSaveAction] = useState<(() => Promise<void>) | null>(null);

  const hasBlockingIssue = pendingControlIssues.some((i) => i.blocking);

  const dismissControlIssues = () => {
    setPendingControlIssues([]);
    setPendingSaveAction(null);
  };

  const confirmControlOverride = async () => {
    if (hasBlockingIssue || !pendingSaveAction) return;
    const action = pendingSaveAction;
    dismissControlIssues();
    await action();
  };

  return {
    pendingControlIssues,
    hasBlockingIssue,
    setPendingControlCheck: (issues: VoucherControlIssue[], saveFn: () => Promise<void>) => {
      setPendingControlIssues(issues);
      setPendingSaveAction(() => saveFn);
    },
    confirmControlOverride,
    dismissControlIssues
  };
}
