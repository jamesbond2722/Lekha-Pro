import type { SqliteDatabase } from '../../db/types';
import type { BalanceSheetReport, ReportGroupMeta, ReportLedgerBreakdownItem } from './types';
import { generateProfitAndLossReport } from './pnlReport';
import { generateTrialBalanceReport } from './trialBalanceReport';
import { resolveGroupLineCode } from '../statementMapping';
import { BsGroupChainRow, classifyBalanceSheetBucket } from './bsBucketClassifier';

export function generateBalanceSheetReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string },
  precomputedPnl?: ReturnType<typeof generateProfitAndLossReport>
): BalanceSheetReport {
  const pnlCumulative = precomputedPnl ?? generateProfitAndLossReport(db, { toDate: filter?.toDate });
  const tb = generateTrialBalanceReport(db, filter);
  const tbMap = new Map(tb.items.map((i) => [i.ledgerId, i]));
  const hasInventoryStock = (pnlCumulative.openingStockPaise || 0) !== 0 || (pnlCumulative.closingStockPaise || 0) !== 0;

  const allGroups = db
    .prepare('SELECT id, name, parent_group_id, nature, fs_line_code FROM account_groups ORDER BY nature ASC, name ASC')
    .all() as BsGroupChainRow[];
  const groupsMap = new Map(allGroups.map((g) => [g.id, g]));
  const groups: ReportGroupMeta[] = allGroups.map((g) => ({
    id: g.id,
    name: g.name,
    parentGroupId: g.parent_group_id ?? null,
    fsLineCode: g.fs_line_code ?? null
  }));

  const ledgersWithGroups = db
    .prepare(`
      SELECT l.id, l.name, l.group_id, l.fs_line_override, l.is_tax_ledger, g.name as group_name, g.nature
      FROM ledgers l
      INNER JOIN account_groups g ON l.group_id = g.id
      WHERE l.is_active = 1
    `)
    .all() as any[];

  let capitalAccountPaise = 0;
  const capitalItems: ReportLedgerBreakdownItem[] = [];
  let loansLiabilityPaise = 0;
  const loansLiabilityItems: ReportLedgerBreakdownItem[] = [];
  let sundryCreditorsPaise = 0;
  const sundryCreditorsItems: ReportLedgerBreakdownItem[] = [];
  let dutiesAndTaxesPaise = 0;
  const dutiesAndTaxesItems: ReportLedgerBreakdownItem[] = [];
  let dutiesAndTaxesItcPaise = 0;
  const dutiesAndTaxesItcItems: ReportLedgerBreakdownItem[] = [];
  let otherLiabilitiesPaise = 0;
  const otherLiabilitiesItems: ReportLedgerBreakdownItem[] = [];

  let fixedAssetsPaise = 0;
  const fixedAssetsItems: ReportLedgerBreakdownItem[] = [];
  let investmentsPaise = 0;
  const investmentsItems: ReportLedgerBreakdownItem[] = [];
  let sundryDebtorsPaise = 0;
  const sundryDebtorsItems: ReportLedgerBreakdownItem[] = [];
  let bankAccountsPaise = 0;
  const bankAccountsItems: ReportLedgerBreakdownItem[] = [];
  let cashInHandPaise = 0;
  const cashInHandItems: ReportLedgerBreakdownItem[] = [];
  let otherAssetsPaise = 0;
  const otherAssetsItems: ReportLedgerBreakdownItem[] = [];
  let stockLedgerOpeningNetDrPaise = 0;

  const isUnderStockInHand = (groupId: string): boolean => {
    let cur: string | null | undefined = groupId;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const g = groupsMap.get(cur);
      if (!g) break;
      if (g.id === 'grp_stock_in_hand' || (g.name || '').toLowerCase() === 'stock-in-hand') return true;
      cur = g.parent_group_id;
    }
    return false;
  };

  for (const l of ledgersWithGroups) {
    const item = tbMap.get(l.id);
    if (!item) continue;

    const effectiveLine = l.fs_line_override || resolveGroupLineCode(l.group_id, groupsMap);
    const isBsLine = Boolean(effectiveLine && (effectiveLine.startsWith('BS.') || effectiveLine.includes('.BS.')));
    if (!isBsLine && (l.nature === 'Income' || l.nature === 'Expense')) continue;
    // In integrated accounts & inventory, Stock-in-Hand ledger opening is replaced by real Closing Stock.
    if (hasInventoryStock && isUnderStockInHand(l.group_id)) {
      stockLedgerOpeningNetDrPaise += item.openingType === 'Dr' ? item.openingPaise : -item.openingPaise;
      continue;
    }

    const netCr = item.closingCrPaise - item.closingDrPaise;
    const netDr = item.closingDrPaise - item.closingCrPaise;
    const makeRow = (amountPaise: number): ReportLedgerBreakdownItem => ({
      ledgerId: l.id,
      name: l.name,
      amountPaise,
      groupId: l.group_id,
      groupName: l.group_name,
      fsLineCode: effectiveLine
    });

    const bucket = classifyBalanceSheetBucket({
      groupId: l.group_id,
      ledgerName: l.name,
      nature: l.nature,
      effectiveLineCode: effectiveLine,
      isTaxLedger: l.is_tax_ledger || 0,
      groupsMap
    });

    switch (bucket) {
      case 'capital':
        capitalAccountPaise += netCr;
        capitalItems.push(makeRow(netCr));
        break;
      case 'loans':
        loansLiabilityPaise += netCr;
        loansLiabilityItems.push(makeRow(netCr));
        break;
      case 'creditors':
        sundryCreditorsPaise += netCr;
        sundryCreditorsItems.push(makeRow(netCr));
        break;
      case 'duties':
        if (netCr >= 0) {
          dutiesAndTaxesPaise += netCr;
          dutiesAndTaxesItems.push(makeRow(netCr));
        } else {
          const itcVal = Math.abs(netCr);
          dutiesAndTaxesItcPaise += itcVal;
          dutiesAndTaxesItcItems.push(makeRow(itcVal));
        }
        break;
      case 'fixedAssets':
        fixedAssetsPaise += netDr;
        fixedAssetsItems.push(makeRow(netDr));
        break;
      case 'investments':
        investmentsPaise += netDr;
        investmentsItems.push(makeRow(netDr));
        break;
      case 'debtors':
        sundryDebtorsPaise += netDr;
        sundryDebtorsItems.push(makeRow(netDr));
        break;
      case 'bank':
        if (netDr >= 0) {
          bankAccountsPaise += netDr;
          bankAccountsItems.push(makeRow(netDr));
        } else {
          const odVal = Math.abs(netDr);
          loansLiabilityPaise += odVal;
          loansLiabilityItems.push(makeRow(odVal));
        }
        break;
      case 'cash':
        cashInHandPaise += netDr;
        cashInHandItems.push(makeRow(netDr));
        break;
      case 'otherLiabilities':
        otherLiabilitiesPaise += netCr;
        otherLiabilitiesItems.push(makeRow(netCr));
        break;
      case 'otherAssets':
        otherAssetsPaise += netDr;
        otherAssetsItems.push(makeRow(netDr));
        break;
    }
  }

  const closingStockPaise = pnlCumulative.closingStockPaise;
  const netProfitPaise = pnlCumulative.netProfitPaise;
  // Opening Stock is already inside cumulative COGS/Net Profit; never double-count Stock-in-Hand ledger opening.
  // Report true net opening discrepancy purely diagnostically.
  const openingDiffPaise =
    tb.totalOpeningDrPaise -
    tb.totalOpeningCrPaise +
    ((pnlCumulative.openingStockPaise || 0) - stockLedgerOpeningNetDrPaise);

  const totalLiabilitiesPaise =
    capitalAccountPaise +
    netProfitPaise +
    loansLiabilityPaise +
    sundryCreditorsPaise +
    dutiesAndTaxesPaise +
    otherLiabilitiesPaise;

  const totalAssetsPaise =
    fixedAssetsPaise +
    investmentsPaise +
    closingStockPaise +
    sundryDebtorsPaise +
    bankAccountsPaise +
    cashInHandPaise +
    dutiesAndTaxesItcPaise +
    otherAssetsPaise;

  const differencePaise = Math.abs(totalLiabilitiesPaise - totalAssetsPaise);
  const isBalanced = differencePaise === 0;

  return {
    liabilities: {
      capitalAccountPaise,
      capitalItems,
      netProfitPaise,
      openingDiffPaise,
      loansLiabilityPaise,
      sundryCreditorsPaise,
      dutiesAndTaxesPaise,
      otherLiabilitiesPaise,
      totalLiabilitiesPaise,
      items: {
        loansLiability: loansLiabilityItems,
        sundryCreditors: sundryCreditorsItems,
        dutiesAndTaxes: dutiesAndTaxesItems,
        otherLiabilities: otherLiabilitiesItems
      }
    },
    assets: {
      fixedAssetsPaise,
      investmentsPaise,
      closingStockPaise,
      sundryDebtorsPaise,
      bankAccountsPaise,
      cashInHandPaise,
      dutiesAndTaxesItcPaise,
      otherAssetsPaise,
      totalAssetsPaise,
      items: {
        fixedAssets: fixedAssetsItems,
        investments: investmentsItems,
        sundryDebtors: sundryDebtorsItems,
        bankAccounts: bankAccountsItems,
        cashInHand: cashInHandItems,
        dutiesAndTaxesItc: dutiesAndTaxesItcItems,
        otherAssets: otherAssetsItems
      }
    },
    groups,
    differencePaise,
    isBalanced
  };
}
