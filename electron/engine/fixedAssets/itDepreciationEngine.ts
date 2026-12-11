/**
 * LekhaPro: Income-Tax Block Depreciation Engine (Sec 32 1961 Act / Sec 33 2025 Act)
 * Enforces 180-day half-rate rule, block WDV roll-forward, excess deletion handling,
 * Statutory Master rate resolution, and single half-up integer paise rounding per tier.
 * Rule: Strictly < 300 lines. Zero floating point for money.
 */

import type { SqliteDatabase } from '../../db/types';
import type { FixedAssetSourceSnapshot } from './fixedAssetSource';

export interface ItBlockScheduleRow {
  blockCode: string;
  blockName: string;
  rateBp: number;
  openingWdvPaise: number;
  additionsFullPaise: number;
  additionsHalfPaise: number;
  deletionsPaise: number;
  netFullBasePaise: number;
  netHalfBasePaise: number;
  depreciationFullPaise: number;
  depreciationHalfPaise: number;
  totalDepreciationPaise: number;
  closingWdvPaise: number;
  shortTermCapitalGainPaise: number;
  ledgerIds: string[];
}

export interface ItDepreciationScheduleResult {
  fyId: string;
  blocks: ItBlockScheduleRow[];
  totalOpeningWdvPaise: number;
  totalAdditionsPaise: number;
  totalDeletionsPaise: number;
  totalAllowableDepreciationPaise: number;
  totalClosingWdvPaise: number;
}

export function roundHalfUpInt(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator === 0) return 0;
  if (numerator < 0) return -roundHalfUpInt(-numerator, denominator);
  return Math.floor((numerator * 2 + denominator) / (2 * denominator));
}

export function countInclusiveDays(putToUseDate: string, fyEndDate: string): number {
  const start = Date.parse(`${putToUseDate.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${fyEndDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}

function resolveStatutoryBlockRateBp(
  db: SqliteDatabase,
  blockCode: string,
  fallbackRateBp: number,
  onDate: string
): number {
  try {
    const hasTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'statutory_master'")
      .get();
    if (!hasTable) return fallbackRateBp;
    const key = `it.dep.block.${blockCode.toLowerCase()}.rate_bp`;
    const row = db
      .prepare(
        `SELECT value_int FROM statutory_master
         WHERE key = ? AND effective_from <= ? AND (effective_to IS NULL OR effective_to >= ?)
         ORDER BY effective_from DESC LIMIT 1`
      )
      .get(key, onDate, onDate) as { value_int?: number } | undefined;
    return typeof row?.value_int === 'number' ? row.value_int : fallbackRateBp;
  } catch {
    return fallbackRateBp;
  }
}

export function computeIncomeTaxScheduleFromSnapshot(
  db: SqliteDatabase,
  snapshot: FixedAssetSourceSnapshot,
  halfRateDaysThreshold: number = 180
): ItDepreciationScheduleResult {
  const blockMap = new Map<
    string,
    {
      blockCode: string;
      blockName: string;
      rateBp: number;
      openingWdvPaise: number;
      additionsFullPaise: number;
      additionsHalfPaise: number;
      deletionsPaise: number;
      ledgerIds: string[];
    }
  >();

  for (const row of snapshot.rows) {
    if (row.isAccumulatedDepLedger) continue;
    const { itBlockCode, itBlockName, itRateBp, isDepreciable } = row.mapping;
    const resolvedRateBp = isDepreciable
      ? resolveStatutoryBlockRateBp(db, itBlockCode, itRateBp, snapshot.endDate)
      : 0;

    let entry = blockMap.get(itBlockCode);
    if (!entry) {
      entry = {
        blockCode: itBlockCode,
        blockName: itBlockName,
        rateBp: resolvedRateBp,
        openingWdvPaise: 0,
        additionsFullPaise: 0,
        additionsHalfPaise: 0,
        deletionsPaise: 0,
        ledgerIds: []
      };
      blockMap.set(itBlockCode, entry);
    }

    entry.openingWdvPaise += row.openingBalancePaise;
    entry.deletionsPaise += row.deductionsPaise;
    entry.ledgerIds.push(row.ledgerId);

    for (const add of row.additionLines) {
      const days = countInclusiveDays(add.putToUseDate, snapshot.endDate);
      if (days >= halfRateDaysThreshold) {
        entry.additionsFullPaise += add.amountPaise;
      } else {
        entry.additionsHalfPaise += add.amountPaise;
      }
    }
  }

  const blocks: ItBlockScheduleRow[] = [];
  let totalOpeningWdvPaise = 0;
  let totalAdditionsPaise = 0;
  let totalDeletionsPaise = 0;
  let totalAllowableDepreciationPaise = 0;
  let totalClosingWdvPaise = 0;

  for (const b of blockMap.values()) {
    let netFullBasePaise = b.openingWdvPaise + b.additionsFullPaise - b.deletionsPaise;
    let excessDeletions = 0;
    if (netFullBasePaise < 0) {
      excessDeletions = Math.abs(netFullBasePaise);
      netFullBasePaise = 0;
    }

    const netHalfBasePaise = Math.max(0, b.additionsHalfPaise - excessDeletions);
    const totalPool = b.openingWdvPaise + b.additionsFullPaise + b.additionsHalfPaise;
    const shortTermCapitalGainPaise = Math.max(0, b.deletionsPaise - totalPool);

    const depreciationFullPaise = roundHalfUpInt(netFullBasePaise * b.rateBp, 10000);
    const halfRateBp = Math.floor(b.rateBp / 2);
    const depreciationHalfPaise = roundHalfUpInt(netHalfBasePaise * halfRateBp, 10000);
    const totalDepreciationPaise = depreciationFullPaise + depreciationHalfPaise;

    const closingWdvPaise = Math.max(0, totalPool - b.deletionsPaise - totalDepreciationPaise);

    totalOpeningWdvPaise += b.openingWdvPaise;
    totalAdditionsPaise += b.additionsFullPaise + b.additionsHalfPaise;
    totalDeletionsPaise += b.deletionsPaise;
    totalAllowableDepreciationPaise += totalDepreciationPaise;
    totalClosingWdvPaise += closingWdvPaise;

    blocks.push({
      blockCode: b.blockCode,
      blockName: b.blockName,
      rateBp: b.rateBp,
      openingWdvPaise: b.openingWdvPaise,
      additionsFullPaise: b.additionsFullPaise,
      additionsHalfPaise: b.additionsHalfPaise,
      deletionsPaise: b.deletionsPaise,
      netFullBasePaise,
      netHalfBasePaise,
      depreciationFullPaise,
      depreciationHalfPaise,
      totalDepreciationPaise,
      closingWdvPaise,
      shortTermCapitalGainPaise,
      ledgerIds: b.ledgerIds
    });
  }

  return {
    fyId: snapshot.fyId,
    blocks,
    totalOpeningWdvPaise,
    totalAdditionsPaise,
    totalDeletionsPaise,
    totalAllowableDepreciationPaise,
    totalClosingWdvPaise
  };
}
