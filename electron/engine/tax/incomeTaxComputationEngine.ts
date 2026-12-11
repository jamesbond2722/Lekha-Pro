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
      rateBp,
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

interface TaxRuleRow {
  regime: string;
  slabs_json: string;
  rebate_87a_limit_paise: number;
  rebate_87a_max_paise: number;
  cess_bp: number;
}

function loadIncomeTaxRule(db: SqliteDatabase, entityType: string, financialYear: string, taxRegime?: string): TaxRuleRow {
  if (taxRegime) {
    const byRegime = db
      .prepare('SELECT regime, slabs_json, rebate_87a_limit_paise, rebate_87a_max_paise, cess_bp FROM income_tax_rules WHERE entity_type = ? AND regime = ? LIMIT 1')
      .get(entityType, taxRegime) as TaxRuleRow | undefined;
    if (byRegime) return byRegime;
  }
  const byFy = db
    .prepare('SELECT regime, slabs_json, rebate_87a_limit_paise, rebate_87a_max_paise, cess_bp FROM income_tax_rules WHERE entity_type = ? AND fy_label = ? LIMIT 1')
    .get(entityType, financialYear) as TaxRuleRow | undefined;
  if (byFy) return byFy;

  const def = db
    .prepare('SELECT regime, slabs_json, rebate_87a_limit_paise, rebate_87a_max_paise, cess_bp FROM income_tax_rules WHERE entity_type = ? ORDER BY is_default DESC LIMIT 1')
    .get(entityType) as TaxRuleRow | undefined;
  if (def) return def;

  return {
    regime: entityType === 'partnership' ? 'STANDARD' : 'NEW_2024',
    slabs_json: entityType === 'partnership' ? '[[0,null,3000]]' : entityType === 'company' ? '[[0,null,2500]]' : '[[0,30000000,0],[30000000,70000000,500],[70000000,100000000,1000],[100000000,120000000,1500],[120000000,150000000,2000],[150000000,null,3000]]',
    rebate_87a_limit_paise: entityType === 'proprietorship' ? 70000000 : 0,
    rebate_87a_max_paise: entityType === 'proprietorship' ? 2500000 : 0,
    cess_bp: 400
  };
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
    taxRegime?: string;
  }
): IncomeTaxComputation {
  const { totalAllowableDepreciationPaise } = computeIncomeTaxDepreciation(db, options.fyId);

  const addBackDep = options.addBackDepreciationBooksPaise || 0;
  const disallowances = options.disallowancesPaise || 0;
  const taxableIncomePaise = Math.max(
    0,
    options.netProfitAsPerBooksPaise + addBackDep + disallowances - totalAllowableDepreciationPaise
  );

  const rule = loadIncomeTaxRule(db, options.entityType, options.financialYear, options.taxRegime);
  const slabs = JSON.parse(rule.slabs_json) as Array<[number, number | null, number]>;
  let grossTaxPaise = 0;
  for (const [minP, maxP, rateBp] of slabs) {
    if (taxableIncomePaise <= minP) continue;
    const upper = maxP === null ? taxableIncomePaise : Math.min(taxableIncomePaise, maxP);
    const slice = Math.max(0, upper - minP);
    grossTaxPaise += Math.round((slice * rateBp) / 10000);
  }
  if (rule.rebate_87a_limit_paise > 0 && taxableIncomePaise <= rule.rebate_87a_limit_paise) {
    const rebateCap = rule.rebate_87a_max_paise || grossTaxPaise;
    grossTaxPaise = Math.max(0, grossTaxPaise - Math.min(grossTaxPaise, rebateCap));
  }

  const taxRateBp = slabs.length === 1 ? slabs[0][2] : 0;
  const cessPaise = Math.round((grossTaxPaise * (rule.cess_bp || 400)) / 10000);
  const totalTaxLiabilityPaise = grossTaxPaise + cessPaise;

  const tdsCreditsPaise = options.tdsCreditsPaise || 0;
  const advanceTaxPaidPaise = options.advanceTaxPaidPaise || 0;
  const netTaxPayableOrRefundPaise = totalTaxLiabilityPaise - tdsCreditsPaise - advanceTaxPaidPaise;

  return {
    entityType: options.entityType,
    financialYear: options.financialYear,
    regime: rule.regime,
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
