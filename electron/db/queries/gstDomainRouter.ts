/**
 * LekhaPro: GST Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  saveGstRate,
  getGstRateForHsn,
  saveCompanyGstRegistration,
  getCompanyGstRegistrations,
  resolvePlaceOfSupply,
  checkEwayApplicability,
  checkEinvoiceApplicability
} from '../../engine/gst/gstMasters';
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
  generateEwayBillJson,
  generateEinvoiceJson,
  recordEinvoiceResponse,
  recordEwayBillDetails
} from '../../engine/gst/ewayAndEinvoiceEngine';
import { runGstHealthChecks } from '../../engine/gst/gstHealthCheckEngine';

export function executeGstDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    // Masters & Rates
    case 'gst:saveRate':
      return saveGstRate(db, params);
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
    case 'gst:generateEwayBill':
      return generateEwayBillJson(db, params?.voucherId);
    case 'gst:generateEinvoice':
      return generateEinvoiceJson(db, params?.voucherId);
    case 'gst:recordEinvoiceResponse':
      return recordEinvoiceResponse(db, params);
    case 'gst:recordEwayDetails':
      return recordEwayBillDetails(db, params);

    // Health Checks
    case 'gst:runHealthChecks':
      return runGstHealthChecks(db, params);

    default:
      return null;
  }
}
