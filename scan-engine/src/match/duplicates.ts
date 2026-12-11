// path: src/match/duplicates.ts
import type { ScanInvoice, KnownInvoice, Issue } from '../core/types';

export type DuplicateKind = 'exact' | 'probable' | 'file_hash' | 'none';

export interface DuplicateResult {
  kind: DuplicateKind;
  matched?: KnownInvoice;
  issues: Issue[];
}

export function normalizeInvoiceNo(s: string): string {
  return s
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[\/\-_.]/g, '')
    .replace(/^0+/, '');
}

export function findDuplicate(
  invoice: Pick<ScanInvoice, 'invoiceNo' | 'invoiceDate' | 'totals' | 'supplier'>,
  known: KnownInvoice[],
  fileHash?: string,
): DuplicateResult {
  const issues: Issue[] = [];
  const supplierGstin = invoice.supplier.gstin.value;
  const supplierId = undefined as string | undefined;

  if (fileHash) {
    const sameFile = known.find(k => k.fileHash && k.fileHash === fileHash);
    if (sameFile) {
      issues.push({
        code: 'DUPLICATE_FILE_HASH', severity: 'block',
        message: `This exact file was already imported (voucher ${sameFile.voucherId ?? 'unknown'}).`,
      });
      return { kind: 'file_hash', matched: sameFile, issues };
    }
  }

  const number = invoice.invoiceNo.value;
  const norm = number ? normalizeInvoiceNo(number) : '';

  if (norm) {
    const exact = known.find(k => {
      const sameSupplier = (supplierGstin && k.supplierGstin === supplierGstin)
        || (supplierId && k.supplierLedgerId === supplierId);
      return sameSupplier && normalizeInvoiceNo(k.invoiceNo) === norm;
    });
    if (exact) {
      issues.push({
        code: 'DUPLICATE_INVOICE', severity: 'block',
        message: `Invoice ${exact.invoiceNo} dated ${exact.date} already entered (voucher ${exact.voucherId ?? 'unknown'}).`,
      });
      return { kind: 'exact', matched: exact, issues };
    }
  }

  const total = invoice.totals.grandTotal.value;
  const date = invoice.invoiceDate.value;
  if (supplierGstin && total !== null && date) {
    const probable = known.find(k => {
      if (k.supplierGstin !== supplierGstin) return false;
      if (k.totalPaise !== total) return false;
      return daysBetween(k.date, date) <= 3;
    });
    if (probable) {
      issues.push({
        code: 'DUPLICATE_PROBABLE', severity: 'block',
        message: `Possible duplicate: same supplier, same total (${probable.totalPaise}), date within 3 days (${probable.date}).`,
      });
      return { kind: 'probable', matched: probable, issues };
    }
  }

  return { kind: 'none', issues };
}

function daysBetween(a: string, b: string): number {
  const ta = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10));
  const tb = Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10));
  return Math.abs(Math.floor((tb - ta) / 86400000));
}
