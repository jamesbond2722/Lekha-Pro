/**
 * LekhaPro: Tax (TDS, TCS & Income Tax) Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  saveTdsSection,
  getTdsSection,
  getAllTdsSections,
  saveTdsCertificate,
  getSectionMappings
} from '../../engine/tax/tdsMasters';
import {
  calculateTds,
  recordTdsDeduction,
  cancelTdsDeduction
} from '../../engine/tax/tdsCalculationEngine';
import {
  recordTdsChallan,
  getTdsChallansByQuarter,
  generateForm26QData,
  exportForm26QJson,
  generateForm16AData
} from '../../engine/tax/tdsChallanAndReturnsEngine';
import {
  saveTcsRule,
  getTcsRule,
  getAllTcsRules,
  calculateTcs,
  generateForm27EQData
} from '../../engine/tax/tcsEngine';
import {
  saveTaxAssetBlock,
  computeIncomeTaxDepreciation,
  computeIncomeTax,
  estimateAdvanceTaxSchedule,
  computePresumptiveTax
} from '../../engine/tax/incomeTaxComputationEngine';

export function executeTaxDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    // 13.1 TDS Masters & Certificates
    case 'tax:getSectionMap':
      return getSectionMappings(db);
    case 'tax:saveSection':
      return saveTdsSection(db, params);
    case 'tax:getSection':
      return getTdsSection(db, params?.sectionCode);
    case 'tax:getAllSections':
      return getAllTdsSections(db);
    case 'tax:saveCertificate':
      return saveTdsCertificate(db, params);

    // 13.2 TDS Calculation & Deductions
    case 'tax:calculateTds':
      return calculateTds(db, params);
    case 'tax:recordDeduction':
      return recordTdsDeduction(db, params);
    case 'tax:cancelDeduction':
      return cancelTdsDeduction(db, params?.voucherId, params?.context);

    // 13.3 TDS Challans, 26Q & 16A
    case 'tax:recordChallan':
      return recordTdsChallan(db, params);
    case 'tax:getChallans':
      return getTdsChallansByQuarter(db, params?.quarter);
    case 'tax:getForm26Q':
      return generateForm26QData(db, params);
    case 'tax:exportForm26Q':
      return exportForm26QJson(db, params);
    case 'tax:getForm16A':
      return generateForm16AData(db, params?.partyId, params?.quarter);

    // 13.5 TCS
    case 'tax:saveTcsRule':
      return saveTcsRule(db, params);
    case 'tax:getTcsRule':
      return getTcsRule(db, params?.sectionCode);
    case 'tax:getAllTcsRules':
      return getAllTcsRules(db);
    case 'tax:calculateTcs':
      return calculateTcs(db, params);
    case 'tax:getForm27EQ':
      return generateForm27EQData(db, params?.quarter);

    // 13.6 Income Tax & Depreciation
    case 'tax:saveAssetBlock':
      return saveTaxAssetBlock(db, params);
    case 'tax:computeDepreciation':
      return computeIncomeTaxDepreciation(db, params?.fyId);
    case 'tax:computeIncomeTax':
      return computeIncomeTax(db, params);

    // 13.7 & 13.8 Advance Tax & Presumptive
    case 'tax:estimateAdvanceTax':
      return estimateAdvanceTaxSchedule(params?.totalEstimatedTaxPaise, params?.paidTillDatePaise);
    case 'tax:computePresumptive':
      return computePresumptiveTax(params?.turnoverCashPaise, params?.turnoverDigitalPaise, params?.scheme);

    default:
      return undefined;
  }
}
