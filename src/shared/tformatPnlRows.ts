import type { PnlView } from '../components/reports/reportViewModels';
import type { PnlF12Config } from './reportF12Config';
import { appendTFormatBucketRows, type TFormatTreeRow } from './tformatTree';

export function buildTFormatPnlRows(params: {
  pnl: PnlView;
  cfg: PnlF12Config;
  expandedIds: Set<string>;
  tr: (s: string) => string;
}): { debitRows: TFormatTreeRow[]; creditRows: TFormatTreeRow[] } {
  const { pnl, cfg, expandedIds, tr } = params;
  const groups = pnl.groups || [];

  const debitRows: TFormatTreeRow[] = [];
  if (cfg.showStockBreakup) {
    debitRows.push({
      id: 'd-op',
      label: tr('Opening Stock'),
      amountPaise: pnl.openingStockPaise,
      tone: 'muted',
      depth: 0,
      hasChildren: false,
      isExpanded: false
    });
  }
  appendTFormatBucketRows({
    out: debitRows,
    id: 'd-pur',
    label: tr('Purchase Accounts'),
    amountPaise: pnl.purchasesTotalPaise,
    items: pnl.purchaseItems,
    groups,
    unwrapRootName: 'Purchase Accounts',
    expandedKeys: expandedIds,
    forceExpand: cfg.isDetailed,
    bold: true
  });
  if (pnl.directExpensesPaise > 0 || cfg.showZeroLines) {
    appendTFormatBucketRows({
      out: debitRows,
      id: 'd-de',
      label: tr('Direct Expenses'),
      amountPaise: pnl.directExpensesPaise,
      items: pnl.directExpenseItems,
      groups,
      unwrapRootName: 'Direct Expenses',
      expandedKeys: expandedIds,
      forceExpand: cfg.isDetailed,
      tone: 'muted'
    });
  }
  if (pnl.grossProfitPaise > 0) {
    debitRows.push({
      id: 'd-gp',
      label: tr('Gross Profit c/d'),
      amountPaise: pnl.grossProfitPaise,
      tone: 'accent',
      depth: 0,
      hasChildren: false,
      isExpanded: false,
      bold: true,
      divider: true
    });
  }
  appendTFormatBucketRows({
    out: debitRows,
    id: 'd-ie',
    label: tr('Indirect Expenses'),
    amountPaise: pnl.indirectExpensesPaise,
    items: pnl.indirectExpenseItems,
    groups,
    unwrapRootName: 'Indirect Expenses',
    expandedKeys: expandedIds,
    forceExpand: cfg.isDetailed,
    bold: true,
    divider: true
  });

  const creditRows: TFormatTreeRow[] = [];
  appendTFormatBucketRows({
    out: creditRows,
    id: 'c-sal',
    label: tr('Sales Accounts'),
    amountPaise: pnl.salesTotalPaise,
    items: pnl.salesItems,
    groups,
    unwrapRootName: 'Sales Accounts',
    expandedKeys: expandedIds,
    forceExpand: cfg.isDetailed,
    bold: true
  });
  if ((pnl.directIncomesPaise || 0) > 0 || cfg.showZeroLines) {
    appendTFormatBucketRows({
      out: creditRows,
      id: 'c-di',
      label: tr('Direct Incomes'),
      amountPaise: pnl.directIncomesPaise || 0,
      items: pnl.directIncomeItems,
      groups,
      unwrapRootName: 'Direct Incomes',
      expandedKeys: expandedIds,
      forceExpand: cfg.isDetailed,
      tone: 'muted'
    });
  }
  if (cfg.showStockBreakup) {
    creditRows.push({
      id: 'c-cs',
      label: tr('Closing Stock'),
      amountPaise: pnl.closingStockPaise,
      tone: 'muted',
      depth: 0,
      hasChildren: false,
      isExpanded: false
    });
  }
  if (pnl.grossProfitPaise > 0) {
    creditRows.push({
      id: 'c-gp',
      label: tr('Gross Profit b/d'),
      amountPaise: pnl.grossProfitPaise,
      tone: 'accent',
      depth: 0,
      hasChildren: false,
      isExpanded: false,
      bold: true,
      divider: true
    });
  }
  appendTFormatBucketRows({
    out: creditRows,
    id: 'c-ii',
    label: tr('Indirect Incomes'),
    amountPaise: pnl.indirectIncomesPaise,
    items: pnl.indirectIncomeItems,
    groups,
    unwrapRootName: 'Indirect Incomes',
    expandedKeys: expandedIds,
    forceExpand: cfg.isDetailed,
    bold: true,
    divider: true
  });

  return { debitRows, creditRows };
}
