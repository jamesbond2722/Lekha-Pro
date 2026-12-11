/**
 * LekhaPro: Frontend Tax Service (TDS, TCS & Income Tax)
 * Interacts with SQLite tax engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';
import type {
  TdsSectionRecord,
  TdsCertificateRecord,
  TdsCalculationResult,
  TdsDeductionRecord,
  TdsChallanRecord,
  TcsRuleRecord,
  TaxAssetBlockRecord,
  TaxDepreciationResult,
  IncomeTaxComputation,
  AdvanceTaxSchedule,
  SectionMapRecord
} from '../../electron/engine/tax/types';
import type { TcsCalculationResult } from '../../electron/engine/tax/tcsEngine';
import type { TdsDeductionRegisterRow } from '../../electron/engine/tax/tdsCalculationEngine';
import type { Form16ACertificate, Form26QRow } from '../../electron/engine/tax/tdsChallanAndReturnsEngine';

export type { SectionMapRecord };

async function executeQuery<T>(name: string, params?: any): Promise<T> {
  const db = getDbBridge();
  if (db?.query) {
    return await db.query(name, params);
  }
  throw new Error('LekhaPro database bridge not available');
}

export const taxService = {
  // 13.1 TDS Masters & Certificates
  async getSectionMap(): Promise<SectionMapRecord[]> {
    return executeQuery('tax:getSectionMap');
  },

  async saveTdsSection(input: {
    sectionCode: string;
    natureOfPayment: string;
    rateBpCompany: number;
    rateBpIndividual: number;
    rateBpNoPan?: number;
    thresholdSinglePaise?: number;
    thresholdAnnualPaise?: number;
    effectiveFrom: string;
    effectiveTo?: string;
  }): Promise<TdsSectionRecord> {
    return executeQuery('tax:saveSection', input);
  },

  async getTdsSection(sectionCode: string): Promise<TdsSectionRecord | null> {
    return executeQuery('tax:getSection', { sectionCode });
  },

  async getAllTdsSections(): Promise<TdsSectionRecord[]> {
    return executeQuery('tax:getAllSections');
  },

  async saveTdsCertificate(input: {
    partyId: string;
    certNo: string;
    sectionCode: string;
    rateBp: number;
    validFrom: string;
    validTo: string;
    limitPaise: number;
  }): Promise<TdsCertificateRecord> {
    return executeQuery('tax:saveCertificate', input);
  },

  // 13.2 TDS / TCS Calculation & Deductions
  async calculateTaxAtSource(input: {
    partyId: string;
    sectionCode: string;
    invoiceAmountPaise: number;
    date: string;
  }): Promise<TdsCalculationResult> {
    return executeQuery('tax:calculateTds', input);
  },

  async calculateTds(input: {
    partyId: string;
    sectionCode: string;
    invoiceAmountPaise: number;
    date: string;
  }): Promise<TdsCalculationResult> {
    return executeQuery('tax:calculateTds', input);
  },

  async recordTdsDeduction(input: {
    voucherId: string;
    voucherEntryId?: string | null;
    partyId: string;
    sectionCode: string;
    basePaise: number;
    rateBp: number;
    tdsPaise: number;
    deductedOn: string;
    certNo?: string;
  }): Promise<TdsDeductionRecord> {
    return executeQuery('tax:recordDeduction', input);
  },

  async cancelTdsDeduction(voucherId: string): Promise<void> {
    return executeQuery('tax:cancelDeduction', { voucherId });
  },

  async listTdsDeductions(): Promise<TdsDeductionRegisterRow[]> {
    return executeQuery('tax:listDeductions');
  },

  async getBooksProfit(fromDate?: string, toDate?: string): Promise<{ netProfitPaise: number; grossProfitPaise: number }> {
    return executeQuery('tax:getBooksProfit', { fromDate, toDate });
  },

  // 13.3 TDS Challans, 26Q & 16A
  async recordTdsChallan(input: {
    challanNo: string;
    bsrCode: string;
    date: string;
    sectionCode: string;
    amountPaise: number;
    interestPaise?: number;
    feePaise?: number;
    filingQuarter: string;
    deductionIds?: string[];
    voucherId?: string;
  }): Promise<TdsChallanRecord> {
    return executeQuery('tax:recordChallan', input);
  },

  async getTdsChallans(quarter: string): Promise<TdsChallanRecord[]> {
    return executeQuery('tax:getChallans', { quarter });
  },

  async getForm26Q(quarter: string, fy?: string): Promise<{ rows: Form26QRow[]; totalAmountPaise: number; totalTdsPaise: number }> {
    return executeQuery('tax:getForm26Q', { quarter, fy });
  },

  async exportForm26Q(options: { quarter: string; tan: string; deductorName: string; fy: string }): Promise<string> {
    return executeQuery('tax:exportForm26Q', options);
  },

  async getForm16A(partyId: string, quarter: string): Promise<Form16ACertificate> {
    return executeQuery('tax:getForm16A', { partyId, quarter });
  },

  // 13.5 TCS
  async saveTcsRule(input: {
    sectionCode: string;
    natureOfGoods: string;
    rateBp: number;
    rateBpNoPan?: number;
    thresholdPaise?: number;
    effectiveFrom: string;
    effectiveTo?: string;
  }): Promise<TcsRuleRecord> {
    return executeQuery('tax:saveTcsRule', input);
  },

  async getTcsRule(sectionCode: string): Promise<TcsRuleRecord | null> {
    return executeQuery('tax:getTcsRule', { sectionCode });
  },

  async getAllTcsRules(): Promise<TcsRuleRecord[]> {
    return executeQuery('tax:getAllTcsRules');
  },

  async calculateTcs(input: {
    partyId: string;
    sectionCode: string;
    saleAmountPaise: number;
    date: string;
  }): Promise<TcsCalculationResult> {
    return executeQuery('tax:calculateTcs', input);
  },

  async getForm27EQ(quarter: string): Promise<{ records: any[]; totalCollectedPaise: number }> {
    return executeQuery('tax:getForm27EQ', { quarter });
  },

  // 13.6 Income Tax & Depreciation
  async saveTaxAssetBlock(input: {
    blockName: string;
    depreciationRateBp: number;
    openingWdvPaise: number;
    additionsMoreThan180DaysPaise?: number;
    additionsLessThan180DaysPaise?: number;
    deletionsPaise?: number;
    fyId: string;
  }): Promise<TaxAssetBlockRecord> {
    return executeQuery('tax:saveAssetBlock', input);
  },

  async computeTaxDepreciation(fyId: string): Promise<{ blocks: TaxDepreciationResult[]; totalAllowableDepreciationPaise: number }> {
    return executeQuery('tax:computeDepreciation', { fyId });
  },

  async computeIncomeTax(options: {
    entityType: 'proprietorship' | 'partnership' | 'company';
    financialYear: string;
    fyId: string;
    netProfitAsPerBooksPaise: number;
    addBackDepreciationBooksPaise?: number;
    disallowancesPaise?: number;
    tdsCreditsPaise?: number;
    advanceTaxPaidPaise?: number;
    taxRegime?: string;
  }): Promise<IncomeTaxComputation> {
    return executeQuery('tax:computeIncomeTax', options);
  },

  // 13.7 & 13.8 Advance Tax & Presumptive
  async estimateAdvanceTax(
    totalEstimatedTaxPaise: number,
    paidTillDatePaise?: number
  ): Promise<AdvanceTaxSchedule> {
    return executeQuery('tax:estimateAdvanceTax', { totalEstimatedTaxPaise, paidTillDatePaise });
  },

  async computePresumptiveTax(
    turnoverCashPaise: number,
    turnoverDigitalPaise: number,
    scheme: '44AD' | '44ADA'
  ): Promise<{ deemedProfitPaise: number; minimumRateBp: number; scheme: string }> {
    return executeQuery('tax:computePresumptive', { turnoverCashPaise, turnoverDigitalPaise, scheme });
  },

  async getComplianceCalendar(fyStartYear?: number, asOfDate?: string): Promise<any[]> {
    return executeQuery('tax:getComplianceCalendar', { fyStartYear, asOfDate });
  },

  async markComplianceFiled(input: {
    id: string;
    category: string;
    title: string;
    period: string;
    dueDate: string;
    filedOn: string;
    ackNumber?: string;
  }): Promise<any> {
    return executeQuery('tax:markComplianceFiled', input);
  }
};
