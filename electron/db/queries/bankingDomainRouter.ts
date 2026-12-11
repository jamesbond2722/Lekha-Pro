/**
 * LekhaPro: Banking Domain Query Router
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  createChequeBook,
  getChequeBooks,
  issueCheque,
  updateChequeStatus,
  handleChequeBounce,
  getChequeRegister,
  saveChequePrintConfig,
  getChequePrintConfig
} from '../../engine/banking/chequeEngine';
import {
  reconcileVoucherEntry,
  unreconcileVoucherEntry,
  computeBrsStatement,
  getBrsLedgerRows
} from '../../engine/banking/reconciliationEngine';
import {
  listPostDatedVouchers,
  regularizePostDatedVoucher
} from '../../engine/banking/pdcEngine';
import {
  importStatementLines,
  autoMatchStatementLines
} from '../../engine/banking/statementAutoMatch';
import {
  recordCashCount,
  checkCashInHandLimit,
  getCashCountHistory
} from '../../engine/banking/cashControlEngine';
import {
  generatePaymentAdvice,
  generateUpiQrString,
  generateVendorPaymentCsv
} from '../../engine/banking/paymentAdviceEngine';

export function executeBankingDomainQuery(
  db: SqliteDatabase,
  queryName: string,
  params?: any
): any {
  switch (queryName) {
    // Cheque Management
    case 'banking:createChequeBook':
      return createChequeBook(db, params);
    case 'banking:listChequeBooks':
      return getChequeBooks(db, params?.ledgerId);
    case 'banking:issueCheque':
      return issueCheque(db, params);
    case 'banking:updateChequeStatus':
      return updateChequeStatus(db, params);
    case 'banking:handleChequeBounce':
      return handleChequeBounce(db, params);
    case 'banking:getChequeRegister':
      return getChequeRegister(db, params || {});
    case 'banking:saveChequePrintConfig':
      return saveChequePrintConfig(db, params);
    case 'banking:getChequePrintConfig':
      return getChequePrintConfig(db, params?.bankLedgerId);

    // Bank Reconciliation (BRS)
    case 'banking:reconcileEntry':
      return reconcileVoucherEntry(db, params);
    case 'banking:unreconcileEntry':
      return unreconcileVoucherEntry(db, params?.voucherEntryId, params?.context);
    case 'banking:computeBrs':
      return computeBrsStatement(db, params);
    case 'banking:getBrsRows':
      return getBrsLedgerRows(db, params || {});
    case 'banking:listPdc':
      return listPostDatedVouchers(db);
    case 'banking:regularizePdc':
      return regularizePostDatedVoucher(db, params?.voucherId, params?.userId);

    // Bank Statement & Auto-Match
    case 'banking:importStatement':
      return importStatementLines(db, params?.bankLedgerId, params?.lines || []);
    case 'banking:autoMatchStatement':
      return autoMatchStatementLines(db, params?.bankLedgerId, params?.options);

    // Cash Controls
    case 'banking:recordCashCount':
      return recordCashCount(db, params);
    case 'banking:checkCashLimit':
      return checkCashInHandLimit(db, params?.cashLedgerId, params?.limitPaise);
    case 'banking:getCashCountHistory':
      return getCashCountHistory(db, params?.cashLedgerId, params?.fromDate, params?.toDate);

    // Payment Advice, QR & Bulk Vendor Payments
    case 'banking:getPaymentAdvice':
      return generatePaymentAdvice(db, params?.voucherId);
    case 'banking:generateUpiQr':
      return generateUpiQrString(params);
    case 'banking:exportVendorPaymentCsv':
      return generateVendorPaymentCsv(params?.payments || [], params?.format);

    default:
      return null;
  }
}
