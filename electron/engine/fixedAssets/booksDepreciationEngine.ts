/**
 * LekhaPro: Books Depreciation Engine (Companies Act Schedule II / Custom SLM & WDV)
 * Computes pro-rata daily depreciation in integer paise, rounded half-up once per
 * asset or addition line (never per day) per the Part G rounding decision.
 * Rule: Strictly < 300 lines. Zero floating point for money.
 */

import type { FixedAssetSourceSnapshot } from './fixedAssetSource';
import { countInclusiveDays, roundHalfUpInt } from './itDepreciationEngine';

export interface BooksDepreciationRow {
  ledgerId: string;
  ledgerName: string;
  method: 'SLM' | 'WDV' | 'NONE';
  rateBp: number;
  usefulLifeYears: number;
  residualBp: number;
  grossOpeningPaise: number;
  additionsPaise: number;
  deductionsPaise: number;
  grossClosingPaise: number;
  accumulatedDepOpeningPaise: number;
  depreciationForYearPaise: number;
  netClosingPaise: number;
}

export interface BooksDepreciationScheduleResult {
  fyId: string;
  daysInYear: number;
  rows: BooksDepreciationRow[];
  totalGrossOpeningPaise: number;
  totalAdditionsPaise: number;
  totalDeductionsPaise: number;
  totalGrossClosingPaise: number;
  totalDepreciationPaise: number;
  totalNetClosingPaise: number;
}

export function computeSingleBooksChargePaise(params: {
  costPaise: number;
  residualBp: number;
  method: 'SLM' | 'WDV' | 'NONE';
  rateBp: number;
  usefulLifeYears: number;
  daysUsed: number;
  daysInYear: number;
}): number {
  const { costPaise, residualBp, method, rateBp, usefulLifeYears, daysUsed, daysInYear } = params;
  if (method === 'NONE' || costPaise <= 0 || daysUsed <= 0 || daysInYear <= 0) return 0;

  const residualPaise = roundHalfUpInt(costPaise * residualBp, 10000);
  const depreciableBase = Math.max(0, costPaise - residualPaise);
  if (depreciableBase === 0) return 0;

  let rawCharge = 0;
  if (method === 'SLM' && usefulLifeYears > 0) {
    rawCharge = roundHalfUpInt(depreciableBase * daysUsed, usefulLifeYears * daysInYear);
  } else {
    const base = method === 'SLM' ? depreciableBase : costPaise;
    rawCharge = roundHalfUpInt(base * rateBp * daysUsed, 10000 * daysInYear);
  }

  return Math.min(depreciableBase, rawCharge);
}

export function computeBooksScheduleFromSnapshot(snapshot: FixedAssetSourceSnapshot): BooksDepreciationScheduleResult {
  const daysInYear = Math.max(1, countInclusiveDays(snapshot.startDate, snapshot.endDate));
  const rows: BooksDepreciationRow[] = [];

  let totalGrossOpeningPaise = 0;
  let totalAdditionsPaise = 0;
  let totalDeductionsPaise = 0;
  let totalGrossClosingPaise = 0;
  let totalDepreciationPaise = 0;
  let totalNetClosingPaise = 0;

  for (const row of snapshot.rows) {
    if (row.isAccumulatedDepLedger) continue;
    const { booksMethod, booksRateBp, booksUsefulLifeYears, booksResidualBp, isDepreciable } = row.mapping;
    const effectiveMethod = isDepreciable ? booksMethod : 'NONE';

    const openingDep = computeSingleBooksChargePaise({
      costPaise: Math.max(0, row.openingBalancePaise - row.deductionsPaise),
      residualBp: booksResidualBp,
      method: effectiveMethod,
      rateBp: booksRateBp,
      usefulLifeYears: booksUsefulLifeYears,
      daysUsed: daysInYear,
      daysInYear
    });

    let additionsDep = 0;
    for (const add of row.additionLines) {
      const daysUsed = countInclusiveDays(add.putToUseDate, snapshot.endDate);
      additionsDep += computeSingleBooksChargePaise({
        costPaise: add.amountPaise,
        residualBp: booksResidualBp,
        method: effectiveMethod,
        rateBp: booksRateBp,
        usefulLifeYears: booksUsefulLifeYears,
        daysUsed,
        daysInYear
      });
    }

    const grossClosingPaise = row.openingBalancePaise + row.additionsPaise - row.deductionsPaise;
    const depreciationForYearPaise = Math.min(Math.max(0, grossClosingPaise), openingDep + additionsDep);
    const netClosingPaise = grossClosingPaise - depreciationForYearPaise;

    totalGrossOpeningPaise += row.openingBalancePaise;
    totalAdditionsPaise += row.additionsPaise;
    totalDeductionsPaise += row.deductionsPaise;
    totalGrossClosingPaise += grossClosingPaise;
    totalDepreciationPaise += depreciationForYearPaise;
    totalNetClosingPaise += netClosingPaise;

    rows.push({
      ledgerId: row.ledgerId,
      ledgerName: row.ledgerName,
      method: effectiveMethod,
      rateBp: booksRateBp,
      usefulLifeYears: booksUsefulLifeYears,
      residualBp: booksResidualBp,
      grossOpeningPaise: row.openingBalancePaise,
      additionsPaise: row.additionsPaise,
      deductionsPaise: row.deductionsPaise,
      grossClosingPaise,
      accumulatedDepOpeningPaise: 0,
      depreciationForYearPaise,
      netClosingPaise
    });
  }

  return {
    fyId: snapshot.fyId,
    daysInYear,
    rows,
    totalGrossOpeningPaise,
    totalAdditionsPaise,
    totalDeductionsPaise,
    totalGrossClosingPaise,
    totalDepreciationPaise,
    totalNetClosingPaise
  };
}
