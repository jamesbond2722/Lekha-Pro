/**
 * LekhaPro: Frontend Banking Service
 * Interacts with SQLite engine over IPC via window.electronAPI.executeQuery
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';
import type {
  ChequeBook,
  ChequeRegisterItem,
  ChequeStatus,
  BrsStatement,
  RawStatementLineInput,
  AutoMatchResult,
  ChequeLayoutCoordinates,
  ChequePrintConfig,
  CashDenominations,
  CashCountRecord,
  VendorPaymentRow
} from '../../electron/engine/banking/types';
import type { PaymentAdviceData } from '../../electron/engine/banking/paymentAdviceEngine';

async function executeQuery<T>(name: string, params?: any): Promise<T> {
  const db = getDbBridge();
  if (db?.query) {
    return await db.query(name, params);
  }
  throw new Error('LekhaPro database bridge not available');
}

export const bankingService = {
  // Cheque Management
  async createChequeBook(input: {
    ledgerId: string;
    bookName?: string;
    seriesFrom: number;
    seriesTo: number;
    width?: number;
  }): Promise<ChequeBook> {
    return executeQuery<ChequeBook>('banking:createChequeBook', input);
  },

  async issueCheque(input: {
    bankLedgerId: string;
    chequeBookId?: string | null;
    chequeNo: string;
    voucherId?: string | null;
    voucherEntryId?: string | null;
    date: string;
    payee: string;
    amountPaise: number;
    isPostDated?: boolean;
  }): Promise<ChequeRegisterItem> {
    return executeQuery<ChequeRegisterItem>('banking:issueCheque', input);
  },

  async updateChequeStatus(input: {
    chequeRegisterId: string;
    status: ChequeStatus;
    clearingDate?: string;
    bounceReason?: string;
  }): Promise<ChequeRegisterItem> {
    return executeQuery<ChequeRegisterItem>('banking:updateChequeStatus', input);
  },

  async handleChequeBounce(input: {
    chequeRegisterId: string;
    bounceReason: string;
    bounceChargesPaise?: number;
    bankChargesLedgerId?: string;
    partyLedgerId?: string;
    autoReverseVoucher?: boolean;
    bounceDate?: string;
  }): Promise<ChequeRegisterItem & { reversalVoucherId?: string | null; chargesVoucherId?: string | null }> {
    return executeQuery<ChequeRegisterItem & { reversalVoucherId?: string | null; chargesVoucherId?: string | null }>(
      'banking:handleChequeBounce',
      input
    );
  },

  async getChequeRegister(filters: {
    bankLedgerId?: string;
    status?: ChequeStatus;
    isPostDated?: boolean;
    fromDate?: string;
    toDate?: string;
  } = {}): Promise<ChequeRegisterItem[]> {
    return executeQuery<ChequeRegisterItem[]>('banking:getChequeRegister', filters);
  },

  async saveChequePrintConfig(input: {
    bankLedgerId: string;
    bankName: string;
    layout: ChequeLayoutCoordinates;
  }): Promise<ChequePrintConfig> {
    return executeQuery<ChequePrintConfig>('banking:saveChequePrintConfig', input);
  },

  async getChequePrintConfig(bankLedgerId: string): Promise<ChequePrintConfig | null> {
    return executeQuery<ChequePrintConfig | null>('banking:getChequePrintConfig', { bankLedgerId });
  },

  // Bank Reconciliation (BRS)
  async reconcileEntry(input: {
    voucherEntryId: string;
    bankLedgerId: string;
    bankDate: string;
    statementRef?: string;
  }) {
    return executeQuery('banking:reconcileEntry', input);
  },

  async unreconcileEntry(voucherEntryId: string): Promise<boolean> {
    return executeQuery<boolean>('banking:unreconcileEntry', { voucherEntryId });
  },

  async listChequeBooks(ledgerId?: string): Promise<ChequeBook[]> {
    return executeQuery<ChequeBook[]>('banking:listChequeBooks', { ledgerId });
  },

  async computeBrs(bankLedgerId: string, asOfDate: string): Promise<BrsStatement> {
    return executeQuery<BrsStatement>('banking:computeBrs', { bankLedgerId, asOfDate });
  },

  async getBrsRows(bankLedgerId: string, fromDate?: string, toDate?: string): Promise<any[]> {
    return executeQuery<any[]>('banking:getBrsRows', { bankLedgerId, fromDate, toDate });
  },

  async listPdcVouchers(): Promise<any[]> {
    return executeQuery<any[]>('banking:listPdc', {});
  },

  async regularizePdcVoucher(voucherId: string): Promise<any> {
    return executeQuery<any>('banking:regularizePdc', { voucherId });
  },

  // Bank Statement Import & Auto-Match
  async importStatement(bankLedgerId: string, lines: RawStatementLineInput[]): Promise<{ importedCount: number; duplicateCount: number }> {
    return executeQuery('banking:importStatement', { bankLedgerId, lines });
  },

  async autoMatchStatement(bankLedgerId: string, options?: { dateWindowDays?: number; autoApplyThreshold?: number }): Promise<AutoMatchResult> {
    return executeQuery<AutoMatchResult>('banking:autoMatchStatement', { bankLedgerId, options });
  },

  // Cash Controls
  async recordCashCount(input: {
    cashLedgerId: string;
    date: string;
    denominations: CashDenominations;
    narration?: string;
    verifiedBy?: string;
  }): Promise<CashCountRecord> {
    return executeQuery<CashCountRecord>('banking:recordCashCount', input);
  },

  async checkCashLimit(
    cashLedgerId: string,
    limitPaise?: number
  ): Promise<{ exceeds: boolean; currentBalancePaise: number; limitPaise: number; excessPaise: number }> {
    return executeQuery<{ exceeds: boolean; currentBalancePaise: number; limitPaise: number; excessPaise: number }>(
      'banking:checkCashLimit',
      { cashLedgerId, limitPaise }
    );
  },

  async getCashCountHistory(cashLedgerId: string, fromDate?: string, toDate?: string): Promise<CashCountRecord[]> {
    return executeQuery<CashCountRecord[]>('banking:getCashCountHistory', { cashLedgerId, fromDate, toDate });
  },

  // Payment Advice, QR & Vendor Payments
  async getPaymentAdvice(voucherId: string): Promise<PaymentAdviceData> {
    return executeQuery<PaymentAdviceData>('banking:getPaymentAdvice', { voucherId });
  },

  generateUpiQr(options: { upiId: string; payeeName: string; amountPaise?: number; transactionNote?: string }): string {
    const params = new URLSearchParams();
    params.append('pa', options.upiId.trim());
    params.append('pn', options.payeeName.trim());
    params.append('cu', 'INR');
    if (options.amountPaise !== undefined && options.amountPaise > 0) {
      params.append('am', (options.amountPaise / 100).toFixed(2));
    }
    if (options.transactionNote) {
      params.append('tn', options.transactionNote.trim());
    }
    return `upi://pay?${params.toString()}`;
  },

  async exportVendorPaymentCsv(payments: VendorPaymentRow[], format?: 'STANDARD' | 'HDFC' | 'ICICI' | 'SBI'): Promise<string> {
    return executeQuery<string>('banking:exportVendorPaymentCsv', { payments, format });
  }
};
