import type { Ledger, VoucherType } from '../../types';
import type { VoucherOpenPreset } from '../../context/useVoucherDraft';
import { generateId } from '../../utils/formatters';

export interface BillSettleTarget {
  partyId: string;
  partyName: string;
  refName: string;
  dueDate?: string;
  type: 'Dr' | 'Cr';
  pendingPaise: number;
}

/**
 * Builds a pre-filled Receipt (for Receivable Dr) or Payment (for Payable Cr)
 * voucher preset with AgstRef bill allocation against the chosen outstanding bill.
 */
export function buildBillSettlementVoucher(
  bill: BillSettleTarget,
  ledgers: Ledger[] = []
): { voucherType: VoucherType; preset: VoucherOpenPreset } {
  const isReceipt = bill.type === 'Dr';
  const voucherType: VoucherType = isReceipt ? 'Receipt' : 'Payment';
  const cashOrBank =
    ledgers.find((l) => l.isBankOrCash || l.groupName?.toLowerCase().includes('cash') || l.groupName?.toLowerCase().includes('bank')) ||
    ledgers.find((l) => l.id !== bill.partyId);

  const counterId = cashOrBank?.id || '';
  const counterName = cashOrBank?.name || 'Cash';
  const amt = Math.max(0, Math.round(bill.pendingPaise || 0));

  const entries = isReceipt
    ? [
        { id: generateId('en'), ledgerId: counterId, ledgerName: counterName, type: 'Dr' as const, amountPaise: amt },
        { id: generateId('en'), ledgerId: bill.partyId, ledgerName: bill.partyName, type: 'Cr' as const, amountPaise: amt }
      ]
    : [
        { id: generateId('en'), ledgerId: bill.partyId, ledgerName: bill.partyName, type: 'Dr' as const, amountPaise: amt },
        { id: generateId('en'), ledgerId: counterId, ledgerName: counterName, type: 'Cr' as const, amountPaise: amt }
      ];

  return {
    voucherType,
    preset: {
      partyLedgerId: bill.partyId,
      referenceNo: bill.refName,
      entries,
      billReferences: [
        {
          ledgerId: bill.partyId,
          refType: 'AgstRef',
          refName: bill.refName,
          amountPaise: amt,
          type: isReceipt ? 'Cr' : 'Dr',
          dueDate: bill.dueDate || ''
        }
      ]
    }
  };
}
