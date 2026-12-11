import type { BsView } from '../components/reports/reportViewModels';
import { appendTFormatBucketRows, type TFormatTreeRow } from './tformatTree';

export function buildTFormatBalanceSheetRows(params: {
  bs: BsView;
  expandedIds: Set<string>;
  isDetailed: boolean;
  tr: (s: string) => string;
}): { liabilityRows: TFormatTreeRow[]; assetRows: TFormatTreeRow[] } {
  const { bs, expandedIds, isDetailed, tr } = params;
  const otherLiab = bs.liabilities.otherLiabilitiesPaise || 0;
  const otherAssets = bs.assets.otherAssetsPaise || 0;
  const investments = bs.assets.investmentsPaise || 0;
  const dutiesItc = bs.assets.dutiesAndTaxesItcPaise || 0;
  const liabItems = bs.liabilities.items || {};
  const assetItems = bs.assets.items || {};
  const groups = bs.groups || [];

  const liabilityRows: TFormatTreeRow[] = [];
  appendTFormatBucketRows({
    out: liabilityRows,
    id: 'l-cap',
    label: tr('Capital Account'),
    amountPaise: bs.liabilities.capitalAccountPaise,
    items: bs.liabilities.capitalItems,
    groups,
    unwrapRootName: 'Capital Account',
    expandedKeys: expandedIds,
    forceExpand: isDetailed,
    bold: true
  });
  liabilityRows.push({
    id: 'l-np',
    label: tr('Add: Net Profit from P&L'),
    amountPaise: bs.liabilities.netProfitPaise,
    tone: 'success',
    depth: 1,
    hasChildren: false,
    isExpanded: false
  });
  if (bs.liabilities.loansLiabilityPaise > 0) {
    appendTFormatBucketRows({
      out: liabilityRows,
      id: 'l-loan',
      label: tr('Loans (Liability)'),
      amountPaise: bs.liabilities.loansLiabilityPaise,
      items: liabItems.loansLiability,
      groups,
      unwrapRootName: 'Loans (Liability)',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      bold: true
    });
  }
  const rawOtherLiabItems = liabItems.otherLiabilities || [];
  const suspenseItems = rawOtherLiabItems.filter((i) => (i.groupName || '').toLowerCase() === 'suspense a/c');
  const nonSuspenseOtherLiabItems = rawOtherLiabItems.filter((i) => (i.groupName || '').toLowerCase() !== 'suspense a/c');
  const suspenseTotal = suspenseItems.reduce((s, i) => s + i.amountPaise, 0);
  const nonSuspenseOtherLiab = otherLiab - suspenseTotal;
  const clTotal = bs.liabilities.sundryCreditorsPaise + bs.liabilities.dutiesAndTaxesPaise + nonSuspenseOtherLiab;
  const clOpen = isDetailed || !expandedIds.has('collapse:l-cl-hdr');
  liabilityRows.push({
    id: 'l-cl-hdr',
    toggleKey: 'l-cl-hdr',
    label: tr('Current Liabilities'),
    amountPaise: clTotal,
    tone: 'section',
    depth: 0,
    hasChildren: true,
    isExpanded: clOpen,
    bold: true,
    divider: true
  });
  if (clOpen) {
    appendTFormatBucketRows({
      out: liabilityRows,
      id: 'l-sc',
      label: tr('Sundry Creditors (Trade Payables)'),
      amountPaise: bs.liabilities.sundryCreditorsPaise,
      items: liabItems.sundryCreditors,
      groups,
      unwrapRootName: 'Sundry Creditors',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      depth: 1,
      tone: 'muted'
    });
    if (bs.liabilities.dutiesAndTaxesPaise > 0) {
      appendTFormatBucketRows({
        out: liabilityRows,
        id: 'l-dt',
        label: tr('Duties & Taxes (Output Tax)'),
        amountPaise: bs.liabilities.dutiesAndTaxesPaise,
        items: liabItems.dutiesAndTaxes,
        groups,
        unwrapRootName: 'Duties & Taxes',
        expandedKeys: expandedIds,
        forceExpand: isDetailed,
        depth: 1,
        tone: 'muted'
      });
    }
    if (nonSuspenseOtherLiab !== 0) {
      appendTFormatBucketRows({
        out: liabilityRows,
        id: 'l-oth',
        label: tr('Other Current Liabilities & Provisions'),
        amountPaise: nonSuspenseOtherLiab,
        items: nonSuspenseOtherLiabItems,
        groups,
        stopParentNames: ['Current Liabilities'],
        expandedKeys: expandedIds,
        forceExpand: isDetailed,
        depth: 1,
        tone: 'muted'
      });
    }
  }
  if (suspenseTotal !== 0) {
    appendTFormatBucketRows({
      out: liabilityRows,
      id: 'l-suspense',
      label: tr('Suspense A/c'),
      amountPaise: suspenseTotal,
      items: suspenseItems,
      groups,
      unwrapRootName: 'Suspense A/c',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      bold: true,
      tone: 'accent'
    });
  }
  const opDiff = bs.liabilities.openingDiffPaise || 0;
  if (opDiff > 0) {
    liabilityRows.push({
      id: 'l-opdiff',
      label: tr('Difference in Opening Balances'),
      amountPaise: opDiff,
      tone: 'accent',
      depth: 0,
      hasChildren: false,
      isExpanded: false,
      bold: true
    });
  }

  const assetRows: TFormatTreeRow[] = [];
  appendTFormatBucketRows({
    out: assetRows,
    id: 'a-fa',
    label: tr('Fixed Assets'),
    amountPaise: bs.assets.fixedAssetsPaise,
    items: assetItems.fixedAssets,
    groups,
    unwrapRootName: 'Fixed Assets',
    expandedKeys: expandedIds,
    forceExpand: isDetailed,
    bold: true
  });
  if (investments > 0) {
    appendTFormatBucketRows({
      out: assetRows,
      id: 'a-inv',
      label: tr('Investments'),
      amountPaise: investments,
      items: assetItems.investments,
      groups,
      unwrapRootName: 'Investments',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      bold: true
    });
  }
  const caTotal =
    bs.assets.closingStockPaise +
    bs.assets.sundryDebtorsPaise +
    bs.assets.bankAccountsPaise +
    bs.assets.cashInHandPaise +
    dutiesItc +
    otherAssets;
  const caOpen = isDetailed || !expandedIds.has('collapse:a-ca-hdr');
  assetRows.push({
    id: 'a-ca-hdr',
    toggleKey: 'a-ca-hdr',
    label: tr('Current Assets'),
    amountPaise: caTotal,
    tone: 'section',
    depth: 0,
    hasChildren: true,
    isExpanded: caOpen,
    bold: true,
    divider: true
  });
  if (caOpen) {
    assetRows.push({
      id: 'a-stk',
      label: tr('Stock-in-Hand (Closing Stock)'),
      amountPaise: bs.assets.closingStockPaise,
      tone: 'muted',
      depth: 1,
      hasChildren: false,
      isExpanded: false,
      bold: true
    });
    appendTFormatBucketRows({
      out: assetRows,
      id: 'a-sd',
      label: tr('Sundry Debtors (Receivables)'),
      amountPaise: bs.assets.sundryDebtorsPaise,
      items: assetItems.sundryDebtors,
      groups,
      unwrapRootName: 'Sundry Debtors',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      depth: 1,
      tone: 'muted',
      bold: true
    });
    appendTFormatBucketRows({
      out: assetRows,
      id: 'a-bank',
      label: tr('Bank Accounts'),
      amountPaise: bs.assets.bankAccountsPaise,
      items: assetItems.bankAccounts,
      groups,
      unwrapRootName: 'Bank Accounts',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      depth: 1,
      tone: 'accent',
      bold: true
    });
    appendTFormatBucketRows({
      out: assetRows,
      id: 'a-cash',
      label: tr('Cash-in-Hand'),
      amountPaise: bs.assets.cashInHandPaise,
      items: assetItems.cashInHand,
      groups,
      unwrapRootName: 'Cash-in-Hand',
      expandedKeys: expandedIds,
      forceExpand: isDetailed,
      depth: 1,
      tone: 'success',
      bold: true
    });
    if (dutiesItc > 0) {
      appendTFormatBucketRows({
        out: assetRows,
        id: 'a-itc',
        label: tr('Duties & Taxes (Input Credit)'),
        amountPaise: dutiesItc,
        items: assetItems.dutiesAndTaxesItc,
        groups,
        unwrapRootName: 'Duties & Taxes',
        expandedKeys: expandedIds,
        forceExpand: isDetailed,
        depth: 1,
        tone: 'muted'
      });
    }
    if (otherAssets !== 0) {
      appendTFormatBucketRows({
        out: assetRows,
        id: 'a-oth',
        label: tr('Loans, Advances & Other Assets'),
        amountPaise: otherAssets,
        items: assetItems.otherAssets,
        groups,
        stopParentNames: ['Current Assets'],
        expandedKeys: expandedIds,
        forceExpand: isDetailed,
        depth: 1,
        tone: 'muted'
      });
    }
  }
  if (opDiff < 0) {
    assetRows.push({
      id: 'a-opdiff',
      label: tr('Difference in Opening Balances'),
      amountPaise: Math.abs(opDiff),
      tone: 'accent',
      depth: 0,
      hasChildren: false,
      isExpanded: false,
      bold: true
    });
  }

  return { liabilityRows, assetRows };
}
