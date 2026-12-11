import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import { BrsRow } from './BrsReconciliationTable';
import { ChequeItem } from './ChequeRegisterSection';
import { bankingService } from '../../services/bankingService';
import { parseBankStatementCsv } from '../../utils/bankStatementMatcher';
import type { ChequeLayoutCoordinates } from '../../../electron/engine/banking/types';

export const DEFAULT_CHEQUE_LAYOUT: ChequeLayoutCoordinates = {
  date: { x: 148, y: 11, letterSpacing: 4 },
  payee: { x: 22, y: 26, maxWidth: 135 },
  amountFigures: { x: 152, y: 40 },
  amountWordsLine1: { x: 28, y: 38 },
  crossing: { x: 16, y: 8, text: 'A/C PAYEE ONLY' }
};

export function mapFallbackBrsRows(vouchers: any[], selectedLedgerId: string): BrsRow[] {
  const rows: BrsRow[] = [];
  vouchers.forEach((v) => {
    v.entries.forEach((entry: any) => {
      if (entry.ledgerId === selectedLedgerId && !v.isOptional && !v.isCancelled) {
        const other = v.entries.find((e: any) => e.ledgerId !== selectedLedgerId);
        rows.push({
          entryId: entry.id,
          voucherId: v.id,
          voucherNo: v.voucherNumber,
          voucherType: v.voucherType,
          date: v.date,
          partyName: other?.ledgerName || v.partyName || 'Bank Transaction',
          debitPaise: entry.type === 'Dr' ? entry.amountPaise : 0,
          creditPaise: entry.type === 'Cr' ? entry.amountPaise : 0,
          bankClearingDate: entry.bankDate || null
        });
      }
    });
  });
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export function mapDbChequesToItems(dbCheques: any[], bankName: string): ChequeItem[] {
  return dbCheques.map((c: any) => ({
    id: c.id,
    chequeNo: c.cheque_no,
    bankName,
    payee: c.payee,
    date: c.date,
    amountPaise: c.amount_paise,
    status: String(c.status || 'issued').toUpperCase() as ChequeItem['status'],
    clearingDate: c.clearing_date || undefined,
    bounceReason: c.bounce_reason || undefined,
    voucherId: c.voucher_id || undefined,
    chequeBookId: c.cheque_book_id || undefined
  }));
}

export async function importBankStatementCsvFile(file: File, selectedLedgerId: string): Promise<string> {
  const text = await file.text();
  const parsed = parseBankStatementCsv(text);
  if (parsed.length === 0) {
    return 'No valid bank statement rows found in CSV.';
  }
  const imp = await bankingService.importStatement(selectedLedgerId, parsed);
  const matchRes = await bankingService.autoMatchStatement(selectedLedgerId, { dateWindowDays: 15, autoApplyThreshold: 80 });
  return `Imported ${imp.importedCount} statement rows, auto-matched ${matchRes.matchedCount} bank entries.`;
}

export async function downloadVendorNeftCsv(
  brsRows: BrsRow[],
  ledgers: any[],
  bankExportFormat: 'STANDARD' | 'HDFC' | 'ICICI' | 'SBI',
  bankName: string,
  currentDate: string
): Promise<string> {
  const paymentRows = brsRows
    .filter((r) => r.creditPaise > 0)
    .map((r) => {
      const partyLedger = ledgers.find((l) => l.name.toLowerCase() === (r.partyName || '').toLowerCase());
      return {
        payeeName: r.partyName,
        accountNo: partyLedger?.bankAccountNo || '',
        ifsc: partyLedger?.bankIfsc || '',
        amountPaise: r.creditPaise,
        remarks: `${r.voucherType} ${r.voucherNo}`
      };
    });
  if (paymentRows.length === 0) {
    return 'No outward bank payments found to export.';
  }
  const csv = await bankingService.exportVendorPaymentCsv(paymentRows, bankExportFormat);
  await saveTextFileWithPicker({
    suggestedFileName: `Bank_Payments_${bankExportFormat}_${bankName}_${currentDate}.csv`,
    content: csv,
    category: 'banking',
    mimeType: 'text/csv;charset=utf-8',
    title: 'Save Bank Payment File',
    filters: [{ name: 'CSV Files (*.csv)', extensions: ['csv'] }],
  });
  return `Exported ${paymentRows.length} bank payment row(s) (${bankExportFormat} format).`;
}
