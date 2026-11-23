/**
 * LekhaPro: Income Tax Computation, Block Depreciation & Advance Tax Estimator
 * Sections 32 (Depreciation), 40(a)(ia), 44AD/44ADA, and 208-211 (Advance Tax)
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in basis points.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type {
  TaxAssetBlockRecord,
  TaxDepreciationResult,
  IncomeTaxComputation,
  AdvanceTaxSchedule
} from './types';

export function saveTaxAssetBlock(
  db: SqliteDatabase,
  input: {
    blockName: string;
    depreciationRateBp: number;
    openingWdvPaise: number;
    additionsMoreThan180DaysPaise?: number;
    additionsLessThan180DaysPaise?: number;
    deletionsPaise?: number;
    fyId: string;
    context?: any;
  }
): TaxAssetBlockRecord {
  const existing = db.prepare('SELECT id FROM tax_asset_blocks WHERE block_name = ? AND fy_id = ?')
    .get(input.blockName, input.fyId) as { id: string } | undefined;
  const id = existing ? existing.id : `tax_blk_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<TaxAssetBlockRecord>({
    db,
    entityType: 'tax_asset_block',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? db.prepare('SELECT * FROM tax_asset_blocks WHERE id = ?').get(id) : null,
    operation: () => {
      const more180 = input.additionsMoreThan180DaysPaise || 0;
      const less180 = input.additionsLessThan180DaysPaise || 0;
      const del = input.deletionsPaise || 0;

      if (existing) {
        db.prepare(`
          UPDATE tax_asset_blocks SET
            depreciation_rate_bp = ?, opening_wdv_paise = ?,
            additions_more_than_180_days_paise = ?, additions_less_than_180_days_paise = ?,
            deletions_paise = ?
          WHERE id = ?
        `).run(input.depreciationRateBp, input.openingWdvPaise, more180, less180, del, id);
      } else {
        db.prepare(`
          INSERT INTO tax_asset_blocks (
            id, block_name, depreciation_rate_bp, opening_wdv_paise,
            additions_more_than_180_days_paise, additions_less_than_180_days_paise,
            deletions_paise, fy_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, input.blockName, input.depreciationRateBp, input.openingWdvPaise, more180, less180, del, input.fyId, now);
      }
      return db.prepare('SELECT * FROM tax_asset_blocks WHERE id = ?').get(id) as TaxAssetBlockRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function computeIncomeTaxDepreciation(
  db: SqliteDatabase,
  fyId: string
): { blocks: TaxDepreciationResult[]; totalAllowableDepreciationPaise: number } {
  const rows = db.prepare('SELECT * FROM tax_asset_blocks WHERE fy_id = ? ORDER BY block_name ASC')
    .all(fyId) as TaxAssetBlockRecord[];

  const results: TaxDepreciationResult[] = [];
  let totalAllowableDepreciationPaise = 0;

  for (const blk of rows) {
    const rateBp = blk.depreciation_rate_bp;
    // Step 1: Base for full rate (opening + additions >= 180 days - deletions)
    let netFullBase = blk.opening_wdv_paise + blk.additions_more_than_180_days_paise - blk.deletions_paise;
    let excessDeletions = 0;
    if (netFullBase < 0) {
      excessDeletions = Math.abs(netFullBase);
      netFullBase = 0;
    }

    const depFull = Math.round((netFullBase * rateBp) / 10000);

    // Step 2: Base for half rate (additions < 180 days minus any excess deletions)
    const halfBase = Math.max(0, blk.additions_less_than_180_days_paise - excessDeletions);
    const depHalf = Math.round((halfBase * Math.floor(rateBp / 2)) / 10000);

    const allowableDep = depFull + depHalf;
    totalAllowableDepreciationPaise += allowableDep;

    const totalPool = blk.opening_wdv_paise + blk.additions_more_than_180_days_paise + blk.additions_less_than_180_days_paise;
    const closingWdv = Math.max(0, totalPool - blk.deletions_paise - allowableDep);

    results.push({
      blockName: blk.block_name,
      openingWdvPaise: blk.opening_wdv_paise,
      additionsFullPaise: blk.additions_more_than_180_days_paise,
      additionsHalfPaise: blk.additions_less_than_180_days_paise,
      deletionsPaise: blk.deletions_paise,
      allowableDepreciationPaise: allowableDep,
      closingWdvPaise: closingWdv
    });
  }

  return { blocks: results, totalAllowableDepreciationPaise };
}

export function computeIncomeTax(
  db: SqliteDatabase,
  options: {
    entityType: 'proprietorship' | 'partnership' | 'company';
    financialYear: string;
    fyId: string;
    netProfitAsPerBooksPaise: number;
    addBackDepreciationBooksPaise?: number;
    disallowancesPaise?: number;
    tdsCreditsPaise?: number;
    advanceTaxPaidPaise?: number;
  }
): IncomeTaxComputation {
  const { totalAllowableDepreciationPaise } = computeIncomeTaxDepreciation(db, options.fyId);

  const addBackDep = options.addBackDepreciationBooksPaise || 0;
  const disallowances = options.disallowancesPaise || 0;
  const taxableIncomePaise = Math.max(
    0,
    options.netProfitAsPerBooksPaise + addBackDep + disallowances - totalAllowableDepreciationPaise
  );

  let grossTaxPaise = 0;
  let taxRateBp = 0;

  if (options.entityType === 'partnership') {
    // Partnership firm: Flat 30%
    taxRateBp = 3000;
    grossTaxPaise = Math.round((taxableIncomePaise * taxRateBp) / 10000);
  } else if (options.entityType === 'company') {
    // Domestic Company: 22% (Section 115BAA) or standard 25%
    taxRateBp = 2500;
    grossTaxPaise = Math.round((taxableIncomePaise * taxRateBp) / 10000);
  } else {
    // Proprietorship (Individual - New Tax Regime default)
    // Slabs: 0-3L @0%, 3-7L @5%, 7-10L @10%, 10-12L @15%, 12-15L @20%, >15L @30%
    taxRateBp = 0; // progressive
    const incomeRs = Math.floor(taxableIncomePaise / 100);
    let taxRs = 0;

    if (incomeRs > 1500000) {
      taxRs += (incomeRs - 1500000) * 0.30;
      taxRs += 300000 * 0.20; // 12L-15L
      taxRs += 200000 * 0.15; // 10L-12L
      taxRs += 300000 * 0.10; // 7L-10L
      taxRs += 400000 * 0.05; // 3L-7L
    } else if (incomeRs > 1200000) {
      taxRs += (incomeRs - 1200000) * 0.20;
      taxRs += 200000 * 0.15;
      taxRs += 300000 * 0.10;
      taxRs += 400000 * 0.05;
    } else if (incomeRs > 1000000) {
      taxRs += (incomeRs - 1000000) * 0.15;
      taxRs += 300000 * 0.10;
      taxRs += 400000 * 0.05;
    } else if (incomeRs > 700000) {
      taxRs += (incomeRs - 700000) * 0.10;
      taxRs += 400000 * 0.05;
    } else if (incomeRs > 300000) {
      taxRs += (incomeRs - 300000) * 0.05;
    }

    // Section 87A rebate: if income <= 7,00,000, tax is nil
    if (incomeRs <= 700000) {
      taxRs = 0;
    }

    grossTaxPaise = Math.round(taxRs * 100);
  }

  // 4% Health & Education Cess
  const cessPaise = Math.round((grossTaxPaise * 400) / 10000);
  const totalTaxLiabilityPaise = grossTaxPaise + cessPaise;

  const tdsCreditsPaise = options.tdsCreditsPaise || 0;
  const advanceTaxPaidPaise = options.advanceTaxPaidPaise || 0;
  const netTaxPayableOrRefundPaise = totalTaxLiabilityPaise - tdsCreditsPaise - advanceTaxPaidPaise;

  return {
    entityType: options.entityType,
    financialYear: options.financialYear,
    netProfitAsPerBooksPaise: options.netProfitAsPerBooksPaise,
    addBackDepreciationBooksPaise: addBackDep,
    deductIncomeTaxDepreciationPaise: totalAllowableDepreciationPaise,
    disallowancesPaise: disallowances,
    taxableIncomePaise,
    taxRateBp,
    grossTaxPaise,
    cessPaise,
    totalTaxLiabilityPaise,
    tdsCreditsPaise,
    advanceTaxPaidPaise,
    netTaxPayableOrRefundPaise
  };
}

export function estimateAdvanceTaxSchedule(
  totalEstimatedTaxPaise: number,
  paidTillDatePaise: number = 0
): AdvanceTaxSchedule {
  // If liability is less than Rs 10,000, advance tax is not mandatory under Sec 208
  if (totalEstimatedTaxPaise < 1000000) {
    return {
      totalEstimatedTaxPaise,
      instalments: []
    };
  }

  const milestones = [
    { dueDate: '15-Jun', percentage: 15 },
    { dueDate: '15-Sep', percentage: 45 },
    { dueDate: '15-Dec', percentage: 75 },
    { dueDate: '15-Mar', percentage: 100 }
  ];

  const cumulativePaid = paidTillDatePaise;

  const instalments = milestones.map((m) => {
    const cumulativeDue = Math.round((totalEstimatedTaxPaise * m.percentage) / 100);
    const amountDueNow = Math.max(0, cumulativeDue - cumulativePaid);
    return {
      dueDate: m.dueDate,
      percentage: m.percentage,
      cumulativeDuePaise: cumulativeDue,
      paidTillDatePaise: cumulativePaid,
      amountDueNowPaise: amountDueNow
    };
  });

  return {
    totalEstimatedTaxPaise,
    instalments
  };
}

export function computePresumptiveTax(
  turnoverCashPaise: number,
  turnoverDigitalPaise: number,
  scheme: '44AD' | '44ADA'
): { deemedProfitPaise: number; minimumRateBp: number; scheme: string } {
  if (scheme === '44ADA') {
    // 50% for professionals
    const totalReceipts = turnoverCashPaise + turnoverDigitalPaise;
    return {
      deemedProfitPaise: Math.round(totalReceipts * 0.50),
      minimumRateBp: 5000,
      scheme: '44ADA'
    };
  }

  // 44AD: 8% on cash turnover, 6% on digital turnover
  const profitCash = Math.round((turnoverCashPaise * 800) / 10000);
  const profitDigital = Math.round((turnoverDigitalPaise * 600) / 10000);

  return {
    deemedProfitPaise: profitCash + profitDigital,
    minimumRateBp: 600, // blend min
    scheme: '44AD'
  };
}
