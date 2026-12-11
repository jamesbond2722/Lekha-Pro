/**
 * LekhaPro: TDS / TCS Masters & Certificates Engine
 * Rule: Strictly < 300 lines.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { TdsSectionRecord, TdsCertificateRecord, SectionMapRecord } from './types';

export function saveTdsSection(
  db: SqliteDatabase,
  input: {
    sectionCode: string;
    natureOfPayment: string;
    rateBpCompany: number;
    rateBpIndividual: number;
    rateBpNoPan?: number;
    thresholdSinglePaise?: number;
    thresholdAnnualPaise?: number;
    effectiveFrom: string;
    effectiveTo?: string;
    context?: any;
  }
): TdsSectionRecord {
  const existing = db.prepare('SELECT id FROM tds_sections WHERE section_code = ?').get(input.sectionCode) as { id: string } | undefined;
  const id = existing ? existing.id : `tds_sec_${crypto.randomUUID()}`;

  return withAudit<TdsSectionRecord>({
    db,
    entityType: 'tds_section',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? db.prepare('SELECT * FROM tds_sections WHERE id = ?').get(id) : null,
    operation: () => {
      if (existing) {
        db.prepare(`
          UPDATE tds_sections SET
            nature_of_payment = ?, rate_bp_company = ?, rate_bp_individual = ?,
            rate_bp_no_pan = ?, threshold_single_paise = ?, threshold_annual_paise = ?,
            effective_from = ?, effective_to = ?
          WHERE id = ?
        `).run(
          input.natureOfPayment, input.rateBpCompany, input.rateBpIndividual,
          input.rateBpNoPan ?? 2000, input.thresholdSinglePaise ?? 0,
          input.thresholdAnnualPaise ?? 0, input.effectiveFrom,
          input.effectiveTo || null, id
        );
      } else {
        db.prepare(`
          INSERT INTO tds_sections (
            id, section_code, nature_of_payment, rate_bp_company,
            rate_bp_individual, rate_bp_no_pan, threshold_single_paise,
            threshold_annual_paise, effective_from, effective_to
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, input.sectionCode.trim(), input.natureOfPayment, input.rateBpCompany,
          input.rateBpIndividual, input.rateBpNoPan ?? 2000,
          input.thresholdSinglePaise ?? 0, input.thresholdAnnualPaise ?? 0,
          input.effectiveFrom, input.effectiveTo || null
        );
      }
      return db.prepare('SELECT * FROM tds_sections WHERE id = ?').get(id) as TdsSectionRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getTdsSection(db: SqliteDatabase, sectionCode: string, onDate?: string): TdsSectionRecord | null {
  if (onDate) {
    const dateStr = onDate.slice(0, 10);
    const datedRow = db
      .prepare(
        `SELECT * FROM tds_sections
         WHERE section_code = ?
           AND (effective_from IS NULL OR effective_from <= ?)
           AND (effective_to IS NULL OR effective_to >= ?)
         ORDER BY effective_from DESC LIMIT 1`
      )
      .get(sectionCode.trim(), dateStr, dateStr) as TdsSectionRecord | undefined;
    if (datedRow) return datedRow;
  }
  const row = db.prepare('SELECT * FROM tds_sections WHERE section_code = ?').get(sectionCode.trim()) as TdsSectionRecord | undefined;
  return row || null;
}

export function getAllTdsSections(db: SqliteDatabase): TdsSectionRecord[] {
  return db.prepare('SELECT * FROM tds_sections ORDER BY section_code ASC').all() as TdsSectionRecord[];
}

export function saveTdsCertificate(
  db: SqliteDatabase,
  input: {
    partyId: string;
    certNo: string;
    sectionCode: string;
    rateBp: number;
    validFrom: string;
    validTo: string;
    limitPaise: number;
    context?: any;
  }
): TdsCertificateRecord {
  const id = `tdscert_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<TdsCertificateRecord>({
    db,
    entityType: 'tds_certificate',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO tds_certificates (
          id, party_id, cert_no, section_code, rate_bp, valid_from,
          valid_to, limit_paise, utilized_paise, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `).run(
        id, input.partyId, input.certNo.trim(), input.sectionCode.trim(),
        input.rateBp, input.validFrom, input.validTo, Math.round(input.limitPaise),
        now, now
      );
      return db.prepare('SELECT * FROM tds_certificates WHERE id = ?').get(id) as TdsCertificateRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getTdsCertificateForParty(
  db: SqliteDatabase,
  partyId: string,
  sectionCode: string,
  date: string
): TdsCertificateRecord | null {
  const row = db.prepare(`
    SELECT * FROM tds_certificates
    WHERE party_id = ?
      AND section_code = ?
      AND valid_from <= ?
      AND valid_to >= ?
      AND utilized_paise < limit_paise
    ORDER BY valid_to ASC LIMIT 1
  `).get(partyId, sectionCode.trim(), date, date) as TdsCertificateRecord | undefined;

  return row || null;
}

export function getSectionMappings(db: SqliteDatabase): SectionMapRecord[] {
  return db.prepare('SELECT * FROM section_map ORDER BY old_ref ASC').all() as SectionMapRecord[];
}
