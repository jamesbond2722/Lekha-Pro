/**
 * LekhaPro: GST Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  saveGstRate,
  listGstRates,
  getGstRateForHsn,
  saveCompanyGstRegistration,
  getCompanyGstRegistrations,
  resolvePlaceOfSupply,
  checkEwayApplicability,
  checkEinvoiceApplicability
} from '../../engine/gst/gstMasters';
import { getGstAuditComparison } from '../../engine/gst/gstReconciliationEngine';
import {
  computeGstBreakup,
  classifySupplyType,
  recordVoucherGstLines,
  getVoucherGstLines
} from '../../engine/gst/voucherGstEngine';
import {
  generateGstr1Summary,
  validateGstr1,
  exportGstr1Json
} from '../../engine/gst/gstr1Engine';
import {
  generateGstr3bSummary,
  exportGstr3bJson
} from '../../engine/gst/gstr3bEngine';
import {
  importGstr2bLines,
  reconcileGstr2bWithBooks,
  getGstr2bReconciliations
} from '../../engine/gst/gstr2bEngine';
import {
  generateEinvoiceJson,
  exportSingleEinvoiceJson,
  recordEinvoiceResponse
} from '../../engine/gst/ewayAndEinvoiceEngine';
import { executeEwayDomainQuery } from './ewayDomainHandlers';
import { runGstHealthChecks } from '../../engine/gst/gstHealthCheckEngine';
import { repairVoucherGstMismatches } from '../../engine/gst/voucherGstAttribution';
import { getGstVarianceDrilldown, repairSingleVoucherGstLines } from '../../engine/gst/gstVarianceEngine';
import { evaluateCompanyGstApplicability, saveGstThreshold } from '../../engine/gst/applicabilityFacts';
import { adviseEinvoiceForCompany } from '../../engine/gst/einvoiceApplicabilityAdvisor';
import { adviseEwayForCompany } from '../../engine/gst/ewayApplicabilityAdvisor';
import { checkEinvoiceReadiness } from '../../engine/gst/einvoiceReadinessChecker';
import { loadEinvoiceInputFromDb } from '../../engine/gst/einvoiceDbLoader';
import { validateEinvoiceInv01Json } from '../../engine/gst/einvoiceJsonValidator';
import {
  listEinvoiceCenterItems,
  bulkExportEinvoiceCenter,
  listEinvoiceExportHistory,
  redownloadEinvoiceExport,
  undoEinvoiceWaitingStatus,
  markEinvoiceProblemStatus
} from '../../engine/gst/einvoiceCenterEngine';
import { importEinvoicePortalResult } from '../../engine/gst/einvoiceResultImporter';
import { cancelEinvoiceIrn } from '../../engine/gst/einvoiceLockAndCancel';

export function executeGstDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  const eway = executeEwayDomainQuery(db, queryName, params);
  if (eway.handled) return eway.result;

  switch (queryName) {
    // Masters & Rates
    case 'gst:saveRate':
      return saveGstRate(db, params);
    case 'gst:listRates':
      return listGstRates(db);
    case 'gst:getRate':
      return getGstRateForHsn(db, params?.hsn, params?.date);
    case 'gst:saveCompanyRegistration':
      return saveCompanyGstRegistration(db, params);
    case 'gst:getCompanyRegistrations':
      return getCompanyGstRegistrations(db);
    case 'gst:resolvePlaceOfSupply':
      return resolvePlaceOfSupply(params?.sellerState, params?.buyerState, params?.isExport, params?.isSez);
    case 'gst:checkEwayApplicability':
      return checkEwayApplicability(db, params?.isInterState, params?.totalInvoicePaise);
    case 'gst:checkEinvoiceApplicability':
      return checkEinvoiceApplicability(db, params?.annualTurnoverPaise);

    // Voucher Lines & Breakup
    case 'gst:computeBreakup':
      return computeGstBreakup(params?.taxablePaise, params?.rateBp, params?.isInterState, params?.cessBp);
    case 'gst:classifySupplyType':
      return classifySupplyType(params);
    case 'gst:recordLines':
      return recordVoucherGstLines(db, params?.voucherId, params?.lines || []);
    case 'gst:getLines':
      return getVoucherGstLines(db, params?.voucherId);

    // GSTR-1
    case 'gst:generateGstr1':
      return generateGstr1Summary(db, params);
    case 'gst:validateGstr1':
      return validateGstr1(params?.summary);
    case 'gst:exportGstr1':
      return exportGstr1Json(params?.summary);

    // GSTR-3B
    case 'gst:generateGstr3b':
      return generateGstr3bSummary(db, params);
    case 'gst:exportGstr3b':
      return exportGstr3bJson(params?.summary);

    // GSTR-2B
    case 'gst:import2b':
      return importGstr2bLines(db, params?.filingPeriod, params?.lines || []);
    case 'gst:reconcile2b':
      return reconcileGstr2bWithBooks(db, params?.filingPeriod, params?.tolerancePaise);
    case 'gst:get2bReconciliations':
      return getGstr2bReconciliations(db, params?.filingPeriod, params?.status);

    // E-Way & E-Invoice
    case 'gst:generateEinvoice':
      return generateEinvoiceJson(db, params?.voucherId, params?.asOfDate);
    case 'gst:exportEinvoiceJson':
      return exportSingleEinvoiceJson(db, params?.voucherId, { asOfDate: params?.asOfDate, context: params?.context });
    case 'gst:validateEinvoiceJson':
      return validateEinvoiceInv01Json(params?.payload);
    case 'gst:listEinvoiceCenter':
      return listEinvoiceCenterItems(db, params);
    case 'gst:bulkExportEinvoice':
      return bulkExportEinvoiceCenter(db, params);
    case 'gst:listEinvoiceExportHistory':
      return listEinvoiceExportHistory(db);
    case 'gst:redownloadEinvoiceExport':
      return redownloadEinvoiceExport(db, params?.historyId, params?.context);
    case 'gst:undoEinvoiceWaiting':
      return undoEinvoiceWaitingStatus(db, params?.voucherIds || [], params?.context);
    case 'gst:markEinvoiceProblem':
      return markEinvoiceProblemStatus(db, params);
    case 'gst:importEinvoiceResult':
      return importEinvoicePortalResult(db, params);
    case 'gst:cancelEinvoiceIrn':
      return cancelEinvoiceIrn(db, params);
    case 'gst:recordEinvoiceResponse':
      return recordEinvoiceResponse(db, params);

    // Health Checks & Audit Comparison
    case 'gst:runHealthChecks':
      return runGstHealthChecks(db, params);
    case 'gst:healthCheck': {
      const settings = db.prepare('SELECT financial_year_start, financial_year_end FROM settings LIMIT 1').get() as any;
      const fromDate = params?.fromDate || settings?.financial_year_start || '2025-04-01';
      const toDate = params?.toDate || settings?.financial_year_end || '2026-03-31';
      const found = runGstHealthChecks(db, { fromDate, toDate });
      const errorCount = found.filter((i) => i.severity === 'ERROR').length;
      const scorePercent = Math.max(0, 100 - errorCount * 15 - found.filter((i) => i.severity === 'WARNING').length * 5);
      return { scorePercent, errorCount, issues: found };
    }
    case 'gst:repairGstLines':
      return repairVoucherGstMismatches(db, params);
    case 'gst:repairSingleVoucherLines':
      return repairSingleVoucherGstLines(db, params?.voucherId);
    case 'gst:getVarianceDrilldown':
      return getGstVarianceDrilldown(db, params);
    case 'gst:applicability':
      return evaluateCompanyGstApplicability(db, params?.onDate || new Date().toISOString().slice(0, 10));
    case 'gst:saveApplicabilityProfile': {
      const p = params || {};
      const now = new Date().toISOString();
      db.prepare('UPDATE settings SET gstin = ?').run(p.gstin || '');
      if (p.gstin) {
        db.prepare(`
          INSERT INTO company_gst_registrations (
            id, gstin, legal_name, state_code, is_default, composition_scheme, qrmp_scheme,
            e_invoice_applicable, e_way_applicable, registration_type, filing_frequency,
            aggregate_turnover_paise, has_exports, has_sez_supplies, deals_in_exempt_or_nil,
            created_at, updated_at
          ) VALUES ('reg_primary', ?, ?, ?, 1, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(gstin) DO UPDATE SET
            registration_type = excluded.registration_type,
            filing_frequency = excluded.filing_frequency,
            aggregate_turnover_paise = excluded.aggregate_turnover_paise,
            has_exports = excluded.has_exports,
            has_sez_supplies = excluded.has_sez_supplies,
            deals_in_exempt_or_nil = excluded.deals_in_exempt_or_nil,
            updated_at = excluded.updated_at
        `).run(
          p.gstin,
          p.legalName || 'Company',
          p.stateCode || p.gstin.slice(0, 2),
          p.registrationType === 'composition' ? 1 : 0,
          p.filingFrequency === 'quarterly_qrmp' ? 1 : 0,
          p.registrationType || 'regular',
          p.filingFrequency || 'monthly',
          Math.round(p.aggregateTurnoverPaise || 0),
          p.hasExports ? 1 : 0,
          p.hasSezSupplies ? 1 : 0,
          p.dealsInExemptOrNil ? 1 : 0,
          p.exemptCategory || 'none',
          p.eInvoiceOverride === null || p.eInvoiceOverride === undefined ? null : (p.eInvoiceOverride ? 1 : 0),
          now,
          now
        );
      }
      return { ok: true };
    }
    case 'gst:saveThreshold':
      return saveGstThreshold(db, params);
    case 'gst:adviseEinvoice':
      return adviseEinvoiceForCompany(db, params?.profile, params?.voucher);
    case 'gst:adviseEway':
      return adviseEwayForCompany(db, params);
    case 'gst:checkEinvoiceReadiness': {
      const input = params?.input || loadEinvoiceInputFromDb(db, params?.voucherId, params?.asOfDate);
      return checkEinvoiceReadiness(input);
    }
    case 'gst:getPeriodFilingStatus': {
      try {
        return db.prepare('SELECT * FROM gst_period_filing_status WHERE filing_period = ?').get(params?.filingPeriod) || null;
      } catch {
        return null;
      }
    }
    case 'gst:markPeriodFiled': {
      const now = new Date().toISOString();
      const fp = String(params?.filingPeriod || '');
      const colAt = params?.returnType === 'gstr1' ? 'gstr1_filed_at' : 'gstr3b_filed_at';
      const colArn = params?.returnType === 'gstr1' ? 'gstr1_arn' : 'gstr3b_arn';
      db.prepare(`
        INSERT INTO gst_period_filing_status (filing_period, ${colAt}, ${colArn}, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(filing_period) DO UPDATE SET
          ${colAt} = excluded.${colAt},
          ${colArn} = excluded.${colArn},
          updated_at = excluded.updated_at
      `).run(fp, now, params?.arn || 'FILED', now);
      return { ok: true };
    }
    case 'gst:getAuditComparison':
      return getGstAuditComparison(db, params);

    default:
      return null;
  }
}
