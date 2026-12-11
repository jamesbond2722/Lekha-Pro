/**
 * LekhaPro: GST Masters & Place of Supply Engine
 * Rule: Strictly < 300 lines.
 * Rule: Rates in basis points (rate_bp), money in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { GstRateRecord, CompanyGstRegistration } from './types';

export function saveGstRate(
  db: SqliteDatabase,
  input: {
    hsnOrSac: string;
    description?: string;
    rateBp: number;
    cessBp?: number;
    effectiveFrom: string;
    effectiveTo?: string;
    sourceNote?: string;
    verifiedOn?: string;
    context?: any;
  }
): GstRateRecord {
  const id = `gr_${crypto.randomUUID()}`;

  return withAudit<GstRateRecord>({
    db,
    entityType: 'gst_rate',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO gst_rates (
          id, hsn_or_sac, description, rate_bp, cess_bp,
          effective_from, effective_to, source_note, verified_on
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, input.hsnOrSac.trim(), input.description || null, input.rateBp,
        input.cessBp || 0, input.effectiveFrom, input.effectiveTo || null,
        input.sourceNote || null, input.verifiedOn || null
      );
      return db.prepare('SELECT * FROM gst_rates WHERE id = ?').get(id) as GstRateRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getGstRateForHsn(
  db: SqliteDatabase,
  hsnOrSac: string,
  date: string
): GstRateRecord | null {
  const row = db.prepare(`
    SELECT * FROM gst_rates
    WHERE hsn_or_sac = ?
      AND effective_from <= ?
      AND (effective_to IS NULL OR effective_to >= ?)
    ORDER BY effective_from DESC LIMIT 1
  `).get(hsnOrSac.trim(), date, date) as GstRateRecord | undefined;

  return row || null;
}

export function listGstRates(db: SqliteDatabase): GstRateRecord[] {
  return db.prepare(`
    SELECT * FROM gst_rates ORDER BY hsn_or_sac ASC, effective_from DESC
  `).all() as GstRateRecord[];
}

export function saveCompanyGstRegistration(
  db: SqliteDatabase,
  input: {
    gstin: string;
    legalName: string;
    tradeName?: string;
    stateCode: string;
    isDefault?: boolean;
    compositionScheme?: boolean;
    qrmpScheme?: boolean;
    eInvoiceApplicable?: boolean;
    eWayApplicable?: boolean;
    context?: any;
  }
): CompanyGstRegistration {
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT id FROM company_gst_registrations WHERE gstin = ?').get(input.gstin) as { id: string } | undefined;
  const id = existing ? existing.id : `cgst_${crypto.randomUUID()}`;

  return withAudit<CompanyGstRegistration>({
    db,
    entityType: 'company_gst_registration',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? db.prepare('SELECT * FROM company_gst_registrations WHERE id = ?').get(id) : null,
    operation: () => {
      if (input.isDefault) {
        db.prepare('UPDATE company_gst_registrations SET is_default = 0').run();
      }

      if (existing) {
        db.prepare(`
          UPDATE company_gst_registrations SET
            legal_name = ?, trade_name = ?, state_code = ?, is_default = ?,
            composition_scheme = ?, qrmp_scheme = ?, e_invoice_applicable = ?,
            e_way_applicable = ?, updated_at = ?
          WHERE id = ?
        `).run(
          input.legalName, input.tradeName || null, input.stateCode,
          input.isDefault ? 1 : 0, input.compositionScheme ? 1 : 0,
          input.qrmpScheme ? 1 : 0, input.eInvoiceApplicable ? 1 : 0,
          input.eWayApplicable ? 1 : 0, now, id
        );
      } else {
        db.prepare(`
          INSERT INTO company_gst_registrations (
            id, gstin, legal_name, trade_name, state_code, is_default,
            composition_scheme, qrmp_scheme, e_invoice_applicable,
            e_way_applicable, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, input.gstin.trim(), input.legalName, input.tradeName || null,
          input.stateCode, input.isDefault ? 1 : 0, input.compositionScheme ? 1 : 0,
          input.qrmpScheme ? 1 : 0, input.eInvoiceApplicable ? 1 : 0,
          input.eWayApplicable ? 1 : 0, now, now
        );
      }

      return db.prepare('SELECT * FROM company_gst_registrations WHERE id = ?').get(id) as CompanyGstRegistration;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getCompanyGstRegistrations(db: SqliteDatabase): CompanyGstRegistration[] {
  return db.prepare('SELECT * FROM company_gst_registrations ORDER BY is_default DESC, gstin ASC')
    .all() as CompanyGstRegistration[];
}

export function getDefaultGstRegistration(db: SqliteDatabase): CompanyGstRegistration | null {
  const row = db.prepare('SELECT * FROM company_gst_registrations WHERE is_default = 1').get() as CompanyGstRegistration | undefined;
  if (row) return row;
  const anyRow = db.prepare('SELECT * FROM company_gst_registrations LIMIT 1').get() as CompanyGstRegistration | undefined;
  return anyRow || null;
}

export function resolvePlaceOfSupply(
  sellerStateCode: string,
  buyerStateCode: string,
  isExport: boolean = false,
  isSez: boolean = false
): { isInterState: boolean; taxType: 'INTRA' | 'INTER' | 'EXPORT' | 'SEZ' } {
  if (isExport) return { isInterState: true, taxType: 'EXPORT' };
  if (isSez) return { isInterState: true, taxType: 'SEZ' };

  const s = sellerStateCode.padStart(2, '0');
  const b = buyerStateCode.padStart(2, '0');
  const isInterState = s !== b;

  return {
    isInterState,
    taxType: isInterState ? 'INTER' : 'INTRA'
  };
}

export function checkEwayApplicability(
  db: SqliteDatabase,
  isInterState: boolean,
  totalInvoicePaise: number
): { applicable: boolean; thresholdPaise: number } {
  const key = isInterState ? 'EWAY_INTERSTATE' : 'EWAY_INTRASTATE';
  const th = db.prepare('SELECT threshold_paise FROM statutory_thresholds WHERE key = ?').get(key) as { threshold_paise: number } | undefined;
  const threshold = th ? th.threshold_paise : (isInterState ? 5000000 : 10000000);

  return {
    applicable: totalInvoicePaise >= threshold,
    thresholdPaise: threshold
  };
}

export function checkEinvoiceApplicability(
  db: SqliteDatabase,
  annualTurnoverPaise: number
): { applicable: boolean; thresholdPaise: number } {
  const th = db.prepare("SELECT threshold_paise FROM statutory_thresholds WHERE key = 'EINVOICE_TURNOVER'").get() as { threshold_paise: number } | undefined;
  const threshold = th ? th.threshold_paise : 500000000; // Rs 5 Cr

  return {
    applicable: annualTurnoverPaise >= threshold,
    thresholdPaise: threshold
  };
}
