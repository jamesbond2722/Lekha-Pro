/**
 * LekhaPro: Frontend GST Service
 * Interacts with SQLite GST engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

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
  if (typeof window !== 'undefined' && (window as any).electronAPI?.executeQuery) {
    return (window as any).electronAPI.executeQuery(name, params);
  }
  throw new Error('Electron API not available');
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
  async generateEwayBill(voucherId: string) {
    return executeQuery('gst:generateEwayBill', { voucherId });
  },

  async generateEinvoice(voucherId: string) {
    return executeQuery('gst:generateEinvoice', { voucherId });
  },

  async recordEinvoiceResponse(input: { voucherId: string; irn: string; ackNo?: string; ackDate?: string; signedQrCode?: string }) {
    return executeQuery('gst:recordEinvoiceResponse', input);
  },

  async recordEwayDetails(input: { voucherId: string; ewayBillNo: string; ewayBillDate: string }) {
    return executeQuery('gst:recordEwayDetails', input);
  },

  // Health Checks
  async runHealthChecks(fromDate: string, toDate: string): Promise<GstHealthIssue[]> {
    return executeQuery('gst:runHealthChecks', { fromDate, toDate });
  }
};
