/**
 * LekhaPro: TDS Calculation & Deduction Engine (Cumulative Thresholds, No-PAN, Lower Deduction)
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise, rates in integer basis points (rate_bp).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { getTdsSection, getTdsCertificateForParty } from './tdsMasters';
import type { TdsCalculationResult, TdsDeductionRecord } from './types';

export function calculateTds(
  db: SqliteDatabase,
  input: {
    partyId: string;
    sectionCode: string;
    invoiceAmountPaise: number;
    date: string;
  }
): TdsCalculationResult {
  const section = getTdsSection(db, input.sectionCode);
  if (!section) {
    throw new Error(`TDS section "${input.sectionCode}" not found.`);
  }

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

  // 2. Check PAN Status (Section 206AA: Higher rate of 20% if No PAN / Invalid PAN)
  const hasValidPan = party.pan && party.pan.trim().length === 10 && party.pan_status === 'valid';
  if (!hasValidPan) {
    const noPanRate = section.rate_bp_no_pan || 2000; // 20%
    const tdsPaise = Math.round((basePaise * noPanRate) / 10000);
    return {
      applicable: true,
      sectionCode: input.sectionCode,
      basePaise,
      rateBp: noPanRate,
      tdsPaise,
      reason: 'No PAN / Invalid PAN: Higher rate under section 206AA applied (20%)'
    };
  }

  // 3. Threshold Check (Single invoice threshold vs Cumulative Annual threshold)
  let exceedsThreshold = false;
  let reason = '';

  if (section.threshold_single_paise > 0 && basePaise >= section.threshold_single_paise) {
    exceedsThreshold = true;
    reason = `Single bill threshold of Rs ${(section.threshold_single_paise / 100).toLocaleString('en-IN')} exceeded`;
  } else if (section.threshold_annual_paise > 0) {
    // Check YTD cumulative deductions and payments to this party under this section
    const startOfYear = `${input.date.slice(0, 4)}-04-01`; // rough financial year start
    const ytd = db.prepare(`
      SELECT COALESCE(SUM(base_paise), 0) AS ytd_base
      FROM tds_deductions
      WHERE party_id = ? AND section_code = ? AND deducted_on >= ? AND deducted_on <= ? AND is_cancelled = 0
    `).get(input.partyId, input.sectionCode, startOfYear, input.date) as { ytd_base: number };

    const cumulative = (ytd?.ytd_base || 0) + basePaise;
    if (cumulative >= section.threshold_annual_paise) {
      exceedsThreshold = true;
      reason = `Cumulative annual threshold of Rs ${(section.threshold_annual_paise / 100).toLocaleString('en-IN')} exceeded`;
    }
  } else {
    // If threshold is 0 (e.g. 194Q or no threshold), always applies
    exceedsThreshold = true;
    reason = 'No threshold statutory deduction';
  }

  if (!exceedsThreshold) {
    return {
      applicable: false,
      sectionCode: input.sectionCode,
      basePaise,
      rateBp: 0,
      tdsPaise: 0,
      reason: 'Amount within statutory exemption threshold'
    };
  }

  // 4. Rate based on Deductee Type (Company vs Individual / HUF)
  const isCompany = party.deductee_type === 'company';
  const rateBp = isCompany ? section.rate_bp_company : section.rate_bp_individual;
  const tdsPaise = Math.round((basePaise * rateBp) / 10000);

  return {
    applicable: true,
    sectionCode: input.sectionCode,
    basePaise,
    rateBp,
    tdsPaise,
    reason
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
