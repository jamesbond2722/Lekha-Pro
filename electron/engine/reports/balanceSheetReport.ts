import type { SqliteDatabase } from '../../db/types';
import type { BalanceSheetReport } from './types';
import { generateProfitAndLossReport } from './pnlReport';
import { generateTrialBalanceReport } from './trialBalanceReport';

export function generateBalanceSheetReport(
  db: SqliteDatabase,
  filter?: { fromDate?: string; toDate?: string }
): BalanceSheetReport {
  // The period version answers "what happened between From and To"; the
  // cumulative version answers "profit to date", which is what a Balance Sheet
  // shows as retained earnings.
  const pnlPeriod = generateProfitAndLossReport(db, filter);
  const pnlCumulative = generateProfitAndLossReport(db, { toDate: filter?.toDate });
  const tb = generateTrialBalanceReport(db, filter);
  const tbMap = new Map(tb.items.map((i) => [i.ledgerId, i]));

  const ledgersWithGroups = db.prepare(`
    SELECT l.id, l.name, l.group_id, g.name as group_name, g.nature
    FROM ledgers l
    INNER JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1
  `).all() as any[];

  let capitalAccountPaise = 0;
  const capitalItems: { name: string; amountPaise: number }[] = [];
  let loansLiabilityPaise = 0;
  let sundryCreditorsPaise = 0;
  let dutiesAndTaxesPaise = 0;
  let dutiesAndTaxesItcPaise = 0;

  let fixedAssetsPaise = 0;
  let investmentsPaise = 0;
  let sundryDebtorsPaise = 0;
  let bankAccountsPaise = 0;
  let cashInHandPaise = 0;

  for (const l of ledgersWithGroups) {
    const item = tbMap.get(l.id);
    if (!item) continue;

    const grpName = l.group_name.toLowerCase();

    if (grpName.includes('capital') || grpName.includes('drawing')) {
      const netCapital = item.closingCrPaise - item.closingDrPaise;
      capitalAccountPaise += netCapital;
      capitalItems.push({ name: l.name, amountPaise: netCapital });
    } else if (grpName.includes('loan')) {
      loansLiabilityPaise += item.closingCrPaise;
    } else if (grpName.includes('creditor')) {
      sundryCreditorsPaise += item.closingCrPaise;
    } else if (grpName.includes('duties') || grpName.includes('tax')) {
      if (item.closingCrPaise > 0) {
        dutiesAndTaxesPaise += item.closingCrPaise;
      } else if (item.closingDrPaise > 0) {
        dutiesAndTaxesItcPaise += item.closingDrPaise;
      }
    } else if (grpName.includes('fixed asset')) {
      fixedAssetsPaise += item.closingDrPaise;
    } else if (grpName.includes('investment')) {
      investmentsPaise += item.closingDrPaise;
    } else if (grpName.includes('debtor')) {
      sundryDebtorsPaise += item.closingDrPaise;
    } else if (grpName.includes('bank')) {
      bankAccountsPaise += item.closingDrPaise;
    } else if (grpName.includes('cash')) {
      cashInHandPaise += item.closingDrPaise;
    }
  }

  const closingStockPaise = pnlCumulative.closingStockPaise;
  const netProfitPaise = pnlCumulative.netProfitPaise;
  // In Indian double-entry accounting (Tally-style), opening inventory without an explicit
  // chart-of-accounts opening ledger balance constitutes the Opening Balance Difference:
  const openingDiffPaise = pnlPeriod.openingStockPaise;

  const totalLiabilitiesPaise =
    capitalAccountPaise +
    netProfitPaise +
    openingDiffPaise +
    loansLiabilityPaise +
    sundryCreditorsPaise +
    dutiesAndTaxesPaise;

  const totalAssetsPaise =
    fixedAssetsPaise +
    investmentsPaise +
    closingStockPaise +
    sundryDebtorsPaise +
    bankAccountsPaise +
    cashInHandPaise +
    dutiesAndTaxesItcPaise;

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
      totalLiabilitiesPaise
    },
    assets: {
      fixedAssetsPaise,
      investmentsPaise,
      closingStockPaise,
      sundryDebtorsPaise,
      bankAccountsPaise,
      cashInHandPaise,
      dutiesAndTaxesItcPaise,
      totalAssetsPaise
    },
    differencePaise,
    isBalanced
  };
}
