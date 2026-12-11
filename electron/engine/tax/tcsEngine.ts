/**
 * LekhaPro: TCS (Tax Collected at Source) Engine
 * Section 206C(1H), scrap, timber, and Form 27EQ returns
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in integer basis points (rate_bp).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { TcsRuleRecord } from './types';

export function saveTcsRule(
  db: SqliteDatabase,
  input: {
    sectionCode: string;
    natureOfGoods: string;
    rateBp: number;
    rateBpNoPan?: number;
    thresholdPaise?: number;
    effectiveFrom: string;
    effectiveTo?: string;
    context?: any;
  }
): TcsRuleRecord {
  const existing = db.prepare('SELECT id FROM tcs_rules WHERE section_code = ?').get(input.sectionCode) as { id: string } | undefined;
  const id = existing ? existing.id : `tcs_rule_${crypto.randomUUID()}`;

  return withAudit<TcsRuleRecord>({
    db,
    entityType: 'tcs_rule',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? db.prepare('SELECT * FROM tcs_rules WHERE id = ?').get(id) : null,
    operation: () => {
      if (existing) {
        db.prepare(`
          UPDATE tcs_rules SET
            nature_of_goods = ?, rate_bp = ?, rate_bp_no_pan = ?,
            threshold_paise = ?, effective_from = ?, effective_to = ?
          WHERE id = ?
        `).run(
          input.natureOfGoods, input.rateBp, input.rateBpNoPan ?? 500,
          input.thresholdPaise ?? 0, input.effectiveFrom, input.effectiveTo || null, id
        );
      } else {
        db.prepare(`
          INSERT INTO tcs_rules (
            id, section_code, nature_of_goods, rate_bp, rate_bp_no_pan,
            threshold_paise, effective_from, effective_to
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, input.sectionCode.trim(), input.natureOfGoods, input.rateBp,
          input.rateBpNoPan ?? 500, input.thresholdPaise ?? 0,
          input.effectiveFrom, input.effectiveTo || null
        );
      }
      return db.prepare('SELECT * FROM tcs_rules WHERE id = ?').get(id) as TcsRuleRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getTcsRule(db: SqliteDatabase, sectionCode: string): TcsRuleRecord | null {
  const row = db.prepare('SELECT * FROM tcs_rules WHERE section_code = ?').get(sectionCode.trim()) as TcsRuleRecord | undefined;
  return row || null;
}

export function getAllTcsRules(db: SqliteDatabase): TcsRuleRecord[] {
  return db.prepare('SELECT * FROM tcs_rules ORDER BY section_code ASC').all() as TcsRuleRecord[];
}

export interface TcsCalculationResult {
  applicable: boolean;
  sectionCode: string;
  grossSalePaise: number;
  taxableBasePaise: number;
  rateBp: number;
  tcsPaise: number;
  reason: string;
}

export function calculateTcs(
  db: SqliteDatabase,
  input: {
    partyId: string;
    sectionCode: string;
    saleAmountPaise: number;
    date: string;
  }
): TcsCalculationResult {
  const rule = getTcsRule(db, input.sectionCode);
  if (!rule) {
    throw new Error(`TCS rule for section "${input.sectionCode}" not found.`);
  }

  const party = db.prepare('SELECT id, name, pan, pan_status FROM ledgers WHERE id = ?')
    .get(input.partyId) as { id: string; name: string; pan: string | null; pan_status: string } | undefined;

  if (!party) {
    throw new Error(`Party "${input.partyId}" not found.`);
  }

  const hasValidPan = party.pan && party.pan.trim().length === 10 && party.pan_status === 'valid';
  const rateBp = hasValidPan ? rule.rate_bp : rule.rate_bp_no_pan;
  const currentSalePaise = Math.round(input.saleAmountPaise);

  // If no threshold is set, TCS applies to full amount
  if (rule.threshold_paise <= 0) {
    const tcsPaise = Math.round((currentSalePaise * rateBp) / 10000);
    return {
      applicable: true,
      sectionCode: input.sectionCode,
      grossSalePaise: currentSalePaise,
      taxableBasePaise: currentSalePaise,
      rateBp,
      tcsPaise,
      reason: `TCS under section ${rule.section_code} applied at ${(rateBp / 100).toFixed(2)}%`
    };
  }

  // Threshold logic (e.g. 206C(1H) on sales > Rs 50 Lakhs)
  // Calculate cumulative sales to this party in the current financial year
  const yearStr = input.date.slice(0, 4);
  const month = parseInt(input.date.slice(5, 7), 10);
  const fyStart = month >= 4 ? `${yearStr}-04-01` : `${parseInt(yearStr, 10) - 1}-04-01`;

  const salesRow = db.prepare(`
    SELECT COALESCE(SUM(total_paise), 0) AS ytd_sales
    FROM vouchers
    WHERE party_ledger_id = ?
      AND LOWER(voucher_type) IN ('sales', 'tax_invoice')
      AND date >= ?
      AND date < ?
      AND is_cancelled = 0
  `).get(input.partyId, fyStart, input.date) as { ytd_sales: number };

  const priorSalesPaise = salesRow?.ytd_sales || 0;
  const cumulativeSalesPaise = priorSalesPaise + currentSalePaise;

  if (cumulativeSalesPaise <= rule.threshold_paise) {
    return {
      applicable: false,
      sectionCode: input.sectionCode,
      grossSalePaise: currentSalePaise,
      taxableBasePaise: 0,
      rateBp: 0,
      tcsPaise: 0,
      reason: `Cumulative sales (Rs ${(cumulativeSalesPaise / 100).toLocaleString('en-IN')}) within threshold of Rs ${(rule.threshold_paise / 100).toLocaleString('en-IN')}`
    };
  }

  // Calculate taxable base exceeding the threshold
  let taxableBasePaise = 0;
  if (priorSalesPaise >= rule.threshold_paise) {
    taxableBasePaise = currentSalePaise;
  } else {
    taxableBasePaise = cumulativeSalesPaise - rule.threshold_paise;
  }

  const tcsPaise = Math.round((taxableBasePaise * rateBp) / 10000);

  return {
    applicable: true,
    sectionCode: input.sectionCode,
    grossSalePaise: currentSalePaise,
    taxableBasePaise,
    rateBp,
    tcsPaise,
    reason: `Sales exceeded Rs ${(rule.threshold_paise / 100).toLocaleString('en-IN')}. TCS applied on excess at ${(rateBp / 100).toFixed(2)}%`
  };
}

export function generateForm27EQData(
  db: SqliteDatabase,
  quarter: string
): { records: any[]; totalCollectedPaise: number } {
  const qUpper = (quarter || '').toUpperCase();
  const months = qUpper === 'Q1' ? ['04', '05', '06'] : qUpper === 'Q2' ? ['07', '08', '09'] : qUpper === 'Q3' ? ['10', '11', '12'] : qUpper === 'Q4' ? ['01', '02', '03'] : null;

  // Aggregate vouchers with TCS entries for the quarter
  const allRecords = db.prepare(`
    SELECT
      v.id AS voucher_id,
      v.voucher_number,
      v.date,
      l.pan,
      l.name AS party_name,
      e.amount_paise AS tcs_amount_paise
    FROM voucher_entries e
    JOIN vouchers v ON e.voucher_id = v.id
    JOIN ledgers l ON v.party_ledger_id = l.id
    JOIN ledgers t ON e.ledger_id = t.id
    WHERE t.name LIKE '%TCS%'
      AND e.type = 'Cr'
      AND v.is_cancelled = 0
    ORDER BY v.date ASC
  `).all() as any[];

  const records = months ? allRecords.filter((r) => months.includes((r.date || '').slice(5, 7))) : allRecords;
  let totalCollectedPaise = 0;
  for (const r of records) {
    totalCollectedPaise += r.tcs_amount_paise || 0;
  }

  return { records, totalCollectedPaise };
}
