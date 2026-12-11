import { Ledger, Voucher, VoucherEntry } from '../types';

export interface DoubleEntryValidation {
  isBalanced: boolean;
  totalDrPaise: number;
  totalCrPaise: number;
  diffPaise: number;
}

export function validateDoubleEntry(entries: VoucherEntry[]): DoubleEntryValidation {
  let totalDrPaise = 0;
  let totalCrPaise = 0;

  for (const entry of entries) {
    const amt = Math.round(entry.amountPaise || 0);
    if (entry.type === 'Dr') {
      totalDrPaise += amt;
    } else {
      totalCrPaise += amt;
    }
  }

  const diffPaise = Math.abs(totalDrPaise - totalCrPaise);
  // Integer arithmetic: exact match
  const isBalanced = totalDrPaise > 0 && diffPaise === 0;

  return {
    isBalanced,
    totalDrPaise,
    totalCrPaise,
    diffPaise
  };
}

export interface GstCalculation {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
}

export function calculateGst(
  taxablePaise: number, 
  gstRatePercent: number, 
  isInterState: boolean
): GstCalculation {
  const taxable = Math.round(taxablePaise || 0);
  const rate = gstRatePercent || 0;

  if (rate === 0 || taxable === 0) {
    return {
      taxablePaise: taxable,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      grandTotalPaise: taxable
    };
  }

  if (isInterState) {
    const igst = Math.round((taxable * rate) / 100);
    return {
      taxablePaise: taxable,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: igst,
      totalTaxPaise: igst,
      grandTotalPaise: taxable + igst
    };
  } else {
    const halfRate = rate / 2;
    const cgst = Math.round((taxable * halfRate) / 100);
    const sgst = Math.round((taxable * halfRate) / 100);
    const totalTax = cgst + sgst;
    return {
      taxablePaise: taxable,
      cgstPaise: cgst,
      sgstPaise: sgst,
      igstPaise: 0,
      totalTaxPaise: totalTax,
      grandTotalPaise: taxable + totalTax
    };
  }
}

export interface LedgerBalance {
  ledgerId: string;
  ledgerName: string;
  groupId: string;
  openingDrPaise: number;
  openingCrPaise: number;
  debitMovementPaise: number;
  creditMovementPaise: number;
  closingBalancePaise: number;
  closingType: 'Dr' | 'Cr';
}

export function calculateAllLedgerBalances(
  ledgers: Ledger[], 
  vouchers: Voucher[],
  upToDate?: string
): Record<string, LedgerBalance> {
  const result: Record<string, LedgerBalance> = {};

  for (const ledger of ledgers) {
    const isDr = ledger.openingBalanceType === 'Dr';
    result[ledger.id] = {
      ledgerId: ledger.id,
      ledgerName: ledger.name,
      groupId: ledger.groupId,
      openingDrPaise: isDr ? ledger.openingBalancePaise : 0,
      openingCrPaise: !isDr ? ledger.openingBalancePaise : 0,
      debitMovementPaise: 0,
      creditMovementPaise: 0,
      closingBalancePaise: 0,
      closingType: 'Dr'
    };
  }

  for (const vch of vouchers) {
    if (vch.isCancelled || vch.isOptional) continue;
    if (upToDate && vch.date > upToDate) continue;

    for (const entry of vch.entries) {
      const b = result[entry.ledgerId];
      if (!b) continue;

      const amt = Math.round(entry.amountPaise || 0);
      if (entry.type === 'Dr') {
        b.debitMovementPaise += amt;
      } else {
        b.creditMovementPaise += amt;
      }
    }
  }

  for (const id in result) {
    const b = result[id];
    const totalDr = b.openingDrPaise + b.debitMovementPaise;
    const totalCr = b.openingCrPaise + b.creditMovementPaise;

    if (totalDr >= totalCr) {
      b.closingBalancePaise = totalDr - totalCr;
      b.closingType = 'Dr';
    } else {
      b.closingBalancePaise = totalCr - totalDr;
      b.closingType = 'Cr';
    }
  }

  return result;
}

// Re-export financial report types & generators
export * from './financialReports';

// Re-export statutory report types & generators
export * from './statutoryReports';
