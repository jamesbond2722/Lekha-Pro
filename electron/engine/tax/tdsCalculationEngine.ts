/**
 * LekhaPro: TDS Calculation & Deduction Engine (Cumulative Thresholds, No-PAN, Lower Deduction)
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in integer basis points (rate_bp).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { getTdsSection, getTdsCertificateForParty } from './tdsMasters';
import { getCompanyPrefs } from '../companyPrefsEngine';
import { checkTdsTcsApplicability } from '../../../src/shared/tdsTcsApplicability';
import type { TdsCalculationResult, TdsDeductionRecord } from './types';

function indianFyStartDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const y = parts[0] || new Date().getFullYear();
  const m = parts[1] || 4;
  const startYear = m < 4 ? y - 1 : y;
  return `${startYear}-04-01`;
}

export function calculateTds(
  db: SqliteDatabase,
  input: {
    partyId: string;
    sectionCode: string;
    invoiceAmountPaise: number;
    date: string;
    includeCumulativeCatchUp?: boolean;
  }
): TdsCalculationResult {
  const dbSection = getTdsSection(db, input.sectionCode, input.date);
  const party = db.prepare('SELECT id, name, pan, pan_status, deductee_type FROM ledgers WHERE id = ?')
    .get(input.partyId) as any;

  if (!party) {
    throw new Error(`Party with ID "${input.partyId}" not found.`);
  }

  const basePaise = Math.round(input.invoiceAmountPaise);

  // 1. Check for Lower Deduction Certificate (Form 13 / Section 197)
  const cert = getTdsCertificateForParty(db, input.partyId, input.sectionCode, input.date);
  if (cert) {
    const unutilized = cert.limit_paise - cert.utilized_paise;
    if (unutilized > 0) {
      const applicableBase = Math.min(basePaise, unutilized);
      const tdsPaise = Math.round((applicableBase * cert.rate_bp) / 10000);
      return {
        applicable: true,
        sectionCode: input.sectionCode,
        basePaise: applicableBase,
        rateBp: cert.rate_bp,
        tdsPaise,
        reason: `Lower deduction certificate ${cert.cert_no} applied at ${(cert.rate_bp / 100).toFixed(2)}%`,
        lowerDeductionCertNo: cert.cert_no
      };
    }
  }

  // 2. Shared Threshold, Deductor Prefs & Rate Engine
  const startOfYear = indianFyStartDate(input.date);
  const ytd = db.prepare(`
    SELECT COALESCE(SUM(base_paise), 0) AS ytd_base,
           COALESCE(SUM(tds_paise), 0) AS ytd_tds
    FROM tds_deductions
    WHERE party_id = ? AND section_code = ? AND deducted_on >= ? AND deducted_on <= ? AND is_cancelled = 0
  `).get(input.partyId, input.sectionCode, startOfYear, input.date) as { ytd_base: number; ytd_tds: number };

  const prefs = getCompanyPrefs(db);
  let entityType: string | undefined;
  try {
    entityType = (db.prepare('SELECT entity_type FROM company_profile LIMIT 1').get() as { entity_type?: string } | undefined)?.entity_type;
  } catch {
    entityType = undefined;
  }
  const hasValidPan = Boolean(party.pan && party.pan.trim().length === 10 && party.pan_status === 'valid');

  const appRes = checkTdsTcsApplicability({
    sectionCode: input.sectionCode,
    voucherDate: input.date,
    billAmountPaise: basePaise,
    partyYtdPaise: ytd?.ytd_base || 0,
    deducteeType: party.deductee_type || undefined,
    panValid: hasValidPan,
    deductorEntityType: entityType,
    deductorTurnoverBand: prefs.turnoverBand as any,
    taxAuditPrevYear: typeof prefs.taxAuditPrevYear === 'boolean' ? prefs.taxAuditPrevYear : undefined,
    overrideVersion: dbSection
      ? {
          rateBpCompany: dbSection.rate_bp_company,
          rateBpIndividual: dbSection.rate_bp_individual,
          rateBpNoPan: dbSection.rate_bp_no_pan,
          thresholdSinglePaise: dbSection.threshold_single_paise,
          thresholdAnnualPaise: dbSection.threshold_annual_paise
        }
      : undefined
  });

  if (!appRes.applicable) {
    return {
      applicable: false,
      sectionCode: input.sectionCode,
      basePaise,
      rateBp: 0,
      tdsPaise: 0,
      reason: appRes.message
    };
  }

  const taxableBase = appRes.taxableBasePaise;
  const rateBp = appRes.rateBp;
  const cumulativeBase = (ytd?.ytd_base || 0) + basePaise;
  const currentBillTds = Math.round((taxableBase * rateBp) / 10000);
  const cumulativeRequired = Math.round((cumulativeBase * rateBp) / 10000);
  const cumulativeCatchUpPaise = Math.max(currentBillTds, cumulativeRequired - (ytd?.ytd_tds || 0));
  const tdsPaise = input.includeCumulativeCatchUp ? cumulativeCatchUpPaise : currentBillTds;

  return {
    applicable: true,
    sectionCode: input.sectionCode,
    basePaise: taxableBase,
    rateBp,
    tdsPaise,
    reason: appRes.message,
    cumulativeCatchUpPaise
  };
}

export function recordTdsDeduction(
  db: SqliteDatabase,
  input: {
    voucherId: string;
    voucherEntryId?: string | null;
    partyId: string;
    sectionCode: string;
    basePaise: number;
    rateBp: number;
    tdsPaise: number;
    deductedOn: string;
    certNo?: string;
    context?: any;
  }
): TdsDeductionRecord {
  const id = `tds_ded_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<TdsDeductionRecord>({
    db,
    entityType: 'tds_deduction',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      // Update utilized amount on certificate if applicable
      if (input.certNo) {
        db.prepare('UPDATE tds_certificates SET utilized_paise = utilized_paise + ?, updated_at = ? WHERE cert_no = ?')
          .run(input.basePaise, now, input.certNo);
      }

      db.prepare(`
        INSERT INTO tds_deductions (
          id, voucher_id, voucher_entry_id, party_id, section_code,
          base_paise, rate_bp, tds_paise, total_tds_paise, deducted_on,
          is_cancelled, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
      `).run(
        id, input.voucherId, input.voucherEntryId || null, input.partyId,
        input.sectionCode, input.basePaise, input.rateBp, input.tdsPaise,
        input.tdsPaise, input.deductedOn, now
      );

      return db.prepare('SELECT * FROM tds_deductions WHERE id = ?').get(id) as TdsDeductionRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function cancelTdsDeduction(
  db: SqliteDatabase,
  voucherId: string,
  context?: any
): void {
  withAudit<boolean>({
    db,
    entityType: 'tds_deduction',
    entityId: voucherId,
    action: 'CANCEL',
    loadBefore: () => db.prepare('SELECT * FROM tds_deductions WHERE voucher_id = ? AND is_cancelled = 0').all(voucherId),
    operation: () => {
      const records = db.prepare('SELECT * FROM tds_deductions WHERE voucher_id = ? AND is_cancelled = 0').all(voucherId) as any[];
      for (const r of records) {
        db.prepare('UPDATE tds_deductions SET is_cancelled = 1 WHERE id = ?').run(r.id);
      }
      return true;
    },
    loadAfter: () => true,
    context
  });
}

export interface TdsDeductionRegisterRow {
  id: string;
  voucherId: string;
  voucherNo: string;
  partyId: string;
  partyName: string;
  pan: string;
  sectionCode: string;
  basePaise: number;
  rateBp: number;
  tdsPaise: number;
  deductedOn: string;
  challanId: string | null;
  challanNo: string | null;
  filingQuarter: string | null;
}

export function listTdsDeductions(db: SqliteDatabase): TdsDeductionRegisterRow[] {
  return db.prepare(`
    SELECT
      d.id,
      d.voucher_id AS voucherId,
      COALESCE(v.voucher_number, '') AS voucherNo,
      d.party_id AS partyId,
      COALESCE(l.name, 'Party') AS partyName,
      COALESCE(l.pan, '') AS pan,
      d.section_code AS sectionCode,
      d.base_paise AS basePaise,
      d.rate_bp AS rateBp,
      d.total_tds_paise AS tdsPaise,
      d.deducted_on AS deductedOn,
      d.challan_id AS challanId,
      c.challan_no AS challanNo,
      c.filing_quarter AS filingQuarter
    FROM tds_deductions d
    LEFT JOIN vouchers v ON v.id = d.voucher_id
    LEFT JOIN ledgers l ON l.id = d.party_id
    LEFT JOIN tds_challans c ON c.id = d.challan_id
    WHERE d.is_cancelled = 0 AND COALESCE(v.is_cancelled, 0) = 0
    ORDER BY d.deducted_on DESC, d.created_at DESC
  `).all() as TdsDeductionRegisterRow[];
}
