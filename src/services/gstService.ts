/**
 * LekhaPro: Frontend GST Service
 * Interacts with SQLite GST engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';
import type {
  GstRateRecord,
  CompanyGstRegistration,
  VoucherGstLine,
  Gstr1Summary,
  Gstr3bSummary,
  Gstr2bRecord,
  Gstr2bMatchResult,
  SupplyType,
  ItcClass
} from '../../electron/engine/gst/types';
import type { GstHealthIssue } from '../../electron/engine/gst/gstHealthCheckEngine';

async function executeQuery<T>(name: string, params?: any): Promise<T> {
  const db = getDbBridge();
  if (db?.query) {
    return await db.query(name, params);
  }
  throw new Error('LekhaPro database bridge not available');
}

export const gstService = {
  // Masters & Rates
  async saveGstRate(input: {
    hsnOrSac: string;
    description?: string;
    rateBp: number;
    cessBp?: number;
    effectiveFrom: string;
    effectiveTo?: string;
    sourceNote?: string;
  }): Promise<GstRateRecord> {
    return executeQuery('gst:saveRate', input);
  },

  async getGstRate(hsn: string, date: string): Promise<GstRateRecord | null> {
    return executeQuery('gst:getRate', { hsn, date });
  },

  async listGstRates(): Promise<GstRateRecord[]> {
    return executeQuery('gst:listRates');
  },

  async saveCompanyRegistration(input: {
    gstin: string;
    legalName: string;
    tradeName?: string;
    stateCode: string;
    isDefault?: boolean;
    compositionScheme?: boolean;
    qrmpScheme?: boolean;
    eInvoiceApplicable?: boolean;
    eWayApplicable?: boolean;
  }): Promise<CompanyGstRegistration> {
    return executeQuery('gst:saveCompanyRegistration', input);
  },

  async getCompanyRegistrations(): Promise<CompanyGstRegistration[]> {
    return executeQuery('gst:getCompanyRegistrations');
  },

  resolvePlaceOfSupply(sellerState: string, buyerState: string, isExport?: boolean, isSez?: boolean) {
    const s = sellerState.padStart(2, '0');
    const b = buyerState.padStart(2, '0');
    return {
      isInterState: isExport || isSez || s !== b,
      taxType: isExport ? 'EXPORT' : isSez ? 'SEZ' : s !== b ? 'INTER' : 'INTRA'
    };
  },

  async checkEwayApplicability(isInterState: boolean, totalInvoicePaise: number) {
    return executeQuery<{ applicable: boolean; thresholdPaise: number }>('gst:checkEwayApplicability', { isInterState, totalInvoicePaise });
  },

  async checkEinvoiceApplicability(annualTurnoverPaise: number) {
    return executeQuery<{ applicable: boolean; thresholdPaise: number }>('gst:checkEinvoiceApplicability', { annualTurnoverPaise });
  },

  async adviseEinvoice(profile: any, voucher: any) {
    return executeQuery<import('../../electron/engine/gst/einvoiceApplicabilityAdvisor').EinvoiceAdvisorDecision>('gst:adviseEinvoice', { profile, voucher });
  },

  async adviseEway(input: import('../../electron/engine/gst/ewayApplicabilityAdvisor').EwayAdvisorInput) {
    return executeQuery<import('../../electron/engine/gst/ewayApplicabilityAdvisor').EwayAdvisorDecision>('gst:adviseEway', input);
  },

  async checkEinvoiceReadiness(params: { voucherId?: string; input?: any; asOfDate?: string }) {
    return executeQuery<import('../../electron/engine/gst/einvoiceTypes').EinvoiceReadinessResult>('gst:checkEinvoiceReadiness', params);
  },

  async saveGstThresholdRule(input: { key: string; valuePaiseOrInt: number; effectiveFrom?: string; note?: string }) {
    return executeQuery<{ ok: boolean }>('gst:saveThreshold', input);
  },

  // Voucher Lines & Calculations
  computeBreakup(taxablePaise: number, rateBp: number, isInterState: boolean, cessBp?: number) {
    const taxable = Math.round(taxablePaise);
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    if (isInterState) {
      igst = Math.round((taxable * rateBp) / 10000);
    } else {
      const halfRate = rateBp / 2;
      cgst = Math.round((taxable * halfRate) / 10000);
      sgst = cgst;
    }
    const cess = cessBp ? Math.round((taxable * cessBp) / 10000) : 0;
    return {
      cgstPaise: cgst,
      sgstPaise: sgst,
      igstPaise: igst,
      cessPaise: cess,
      totalGstPaise: cgst + sgst + igst + cess,
      totalInvoicePaise: taxable + cgst + sgst + igst + cess
    };
  },

  async recordVoucherGstLines(voucherId: string, lines: VoucherGstLine[]) {
    return executeQuery('gst:recordLines', { voucherId, lines });
  },

  async getVoucherGstLines(voucherId: string): Promise<VoucherGstLine[]> {
    return executeQuery('gst:getLines', { voucherId });
  },

  // Returns: GSTR-1, GSTR-3B, GSTR-2B
  async generateGstr1(options: { gstin?: string; filingPeriod: string; fromDate: string; toDate: string }): Promise<Gstr1Summary> {
    return executeQuery('gst:generateGstr1', options);
  },

  validateGstr1(summary: Gstr1Summary) {
    const errors: Array<{ invoiceNo: string; error: string }> = [];
    for (const inv of summary.b2b) {
      if (!inv.ctin || inv.ctin.length !== 15) {
        errors.push({ invoiceNo: inv.inum, error: `Invalid GSTIN "${inv.ctin}".` });
      }
    }
    return errors;
  },

  async validateGstr1Remote(summary: Gstr1Summary): Promise<Array<{ invoiceNo: string; error: string }>> {
    return executeQuery('gst:validateGstr1', { summary });
  },

  async getSalesSeriesGaps(): Promise<Array<{ seriesName: string; missingNumbers: string[] }>> {
    const allSeries = await executeQuery<Array<{ id: string; name: string; voucher_type: string }>>('series:getAll');
    const salesSeries = (allSeries || []).filter((s) => s.voucher_type === 'Sales');
    const results: Array<{ seriesName: string; missingNumbers: string[] }> = [];
    for (const s of salesSeries) {
      const gap = await executeQuery<{ seriesId: string; missingNumbers: string[] }>('series:getGaps', { seriesId: s.id });
      if (gap?.missingNumbers?.length) {
        results.push({ seriesName: s.name, missingNumbers: gap.missingNumbers });
      }
    }
    return results;
  },

  async exportGstr1Json(summary: Gstr1Summary): Promise<string> {
    return executeQuery('gst:exportGstr1', { summary });
  },

  async generateGstr3b(options: { gstin?: string; period: string; fromDate: string; toDate: string }): Promise<Gstr3bSummary> {
    return executeQuery('gst:generateGstr3b', options);
  },

  async exportGstr3bJson(summary: Gstr3bSummary): Promise<string> {
    return executeQuery('gst:exportGstr3b', { summary });
  },

  async importGstr2b(filingPeriod: string, lines: any[]) {
    return executeQuery('gst:import2b', { filingPeriod, lines });
  },

  async reconcileGstr2b(filingPeriod: string, tolerancePaise?: number): Promise<Gstr2bMatchResult> {
    return executeQuery('gst:reconcile2b', { filingPeriod, tolerancePaise });
  },

  async getGstr2bReconciliations(filingPeriod: string, status?: string): Promise<Gstr2bRecord[]> {
    return executeQuery('gst:get2bReconciliations', { filingPeriod, status });
  },

  // E-Way & E-Invoice
  async checkEwayReadiness(voucherId: string) {
    return executeQuery<import('../../electron/engine/gst/ewayTypes').EwayReadinessResult>('gst:checkEwayReadiness', { voucherId });
  },

  async validateEwayJson(payload: unknown) {
    return executeQuery<import('../../electron/engine/gst/ewayJsonValidator').EwayValidationResult>('gst:validateEwayJson', { payload });
  },

  async generateEwayBill(voucherId: string) {
    return executeQuery('gst:generateEwayBill', { voucherId });
  },

  async exportEwayJson(voucherId: string) {
    return executeQuery<{ json: Record<string, any>; jsonText: string; suggestedFileName: string }>('gst:exportEwayJson', { voucherId });
  },

  async saveEwayTransport(input: import('../../electron/engine/gst/ewayAndEinvoiceEngine').SaveEwayTransportInput) {
    return executeQuery<{ ok: boolean }>('gst:saveEwayTransport', input);
  },

  async generateEinvoice(voucherId: string) {
    return executeQuery('gst:generateEinvoice', { voucherId });
  },

  async exportEinvoiceJson(voucherId: string, asOfDate?: string) {
    return executeQuery<{ json: Record<string, any>; jsonText: string; suggestedFileName: string }>('gst:exportEinvoiceJson', { voucherId, asOfDate });
  },

  async validateEinvoiceJson(payload: unknown) {
    return executeQuery<import('../../electron/engine/gst/einvoiceJsonValidator').Inv01ValidationResult>('gst:validateEinvoiceJson', { payload });
  },

  async listEinvoiceCenter(params?: { fromDate?: string; toDate?: string; asOfDate?: string }) {
    return executeQuery<import('../../electron/engine/gst/einvoiceCenterEngine').EinvoiceCenterRow[]>('gst:listEinvoiceCenter', params);
  },

  async bulkExportEinvoice(params: { voucherIds: string[]; companyName?: string; asOfDate?: string }) {
    return executeQuery<{ files: import('../../electron/engine/gst/einvoiceCenterEngine').BulkExportFileResult[]; exportedCount: number }>('gst:bulkExportEinvoice', params);
  },

  async listEinvoiceExportHistory() {
    return executeQuery<import('../../electron/engine/gst/einvoiceCenterEngine').EinvoiceExportHistoryRecord[]>('gst:listEinvoiceExportHistory');
  },

  async redownloadEinvoiceExport(historyId: string) {
    return executeQuery<{ fileName: string; jsonText: string }>('gst:redownloadEinvoiceExport', { historyId });
  },

  async undoEinvoiceWaiting(voucherIds: string[]) {
    return executeQuery<{ updatedCount: number }>('gst:undoEinvoiceWaiting', { voucherIds });
  },

  async markEinvoiceProblem(params: { voucherId: string; problemCode?: string; problemMsg: string; clearToPending?: boolean }) {
    return executeQuery<{ ok: boolean }>('gst:markEinvoiceProblem', params);
  },

  async importEinvoiceResult(params: { content: string; fileName?: string; isBase64?: boolean }) {
    return executeQuery<import('../../electron/engine/gst/einvoiceResultImporter').PortalImportSummary>('gst:importEinvoiceResult', params);
  },

  async cancelEinvoiceIrn(params: { voucherId: string; reasonCode: '1' | '2' | '3' | '4'; reason: string; cancelledAtIso?: string }) {
    return executeQuery<{ success: boolean; voucherId: string; irn: string; cancelledAt: string }>('gst:cancelEinvoiceIrn', params);
  },

  async recordEinvoiceResponse(input: { voucherId: string; irn: string; ackNo?: string; ackDate?: string; signedQrCode?: string }) {
    return executeQuery('gst:recordEinvoiceResponse', input);
  },

  async recordEwayDetails(input: { voucherId: string; ewayBillNo: string; ewayBillDate: string }) {
    return executeQuery('gst:recordEwayDetails', input);
  },

  // Health Checks & Audit Comparison
  async runHealthChecks(fromDate: string, toDate: string): Promise<GstHealthIssue[]> {
    return executeQuery('gst:runHealthChecks', { fromDate, toDate });
  },

  async repairGstLines(fromDate?: string, toDate?: string): Promise<{ repairedCount: number; repairedVoucherIds: string[] }> {
    return executeQuery('gst:repairGstLines', { fromDate, toDate });
  },

  async repairSingleVoucherLines(voucherId: string): Promise<{ repairedCount: number; repairedVoucherIds: string[] }> {
    return executeQuery('gst:repairSingleVoucherLines', { voucherId });
  },

  async getVarianceDrilldown(fromDate: string, toDate: string) {
    return executeQuery<import('../../electron/engine/gst/gstVarianceEngine').GstVarianceDrilldownResult>('gst:getVarianceDrilldown', { fromDate, toDate });
  },

  async getAuditComparison(options: { fromDate: string; toDate: string; filingPeriod: string; gstin?: string }) {
    return executeQuery<import('../../electron/engine/gst/gstReconciliationEngine').GstComparisonResult>(
      'gst:getAuditComparison',
      options
    );
  }
};
