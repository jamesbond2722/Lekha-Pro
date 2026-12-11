/**
 * LekhaPro: Cheque Bounce Accounting Reversal & Charges Helper
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

import type { SqliteDatabase } from '../../db/types';
import { postVoucher } from '../postVoucher';
import type { ChequeRegisterItem, ChequeStatus } from './types';

export interface ChequeBounceInput {
  chequeRegisterId: string;
  bounceReason: string;
  bounceChargesPaise?: number;
  bankChargesLedgerId?: string;
  partyLedgerId?: string;
  autoReverseVoucher?: boolean;
  bounceDate?: string;
  context?: any;
}

export interface ChequeBounceResult extends ChequeRegisterItem {
  reversalVoucherId?: string | null;
  chargesVoucherId?: string | null;
}

type UpdateStatusFn = (
  db: SqliteDatabase,
  input: {
    chequeRegisterId: string;
    status: ChequeStatus;
    clearingDate?: string;
    bounceReason?: string;
    context?: any;
  }
) => ChequeRegisterItem;

export function executeChequeBounceTransaction(
  db: SqliteDatabase,
  input: ChequeBounceInput,
  markStatus: UpdateStatusFn
): ChequeBounceResult {
  const tx = db.transaction((): ChequeBounceResult => {
    const cheque = db
      .prepare('SELECT * FROM cheque_register WHERE id = ?')
      .get(input.chequeRegisterId) as ChequeRegisterItem | undefined;
    if (!cheque) {
      throw new Error(`Cheque with id ${input.chequeRegisterId} not found.`);
    }

    const updatedCheque = markStatus(db, {
      chequeRegisterId: input.chequeRegisterId,
      status: 'bounced',
      bounceReason: input.bounceReason,
      context: input.context
    });

    const bounceDate = input.bounceDate || new Date().toISOString().slice(0, 10);
    let reversalVoucherId: string | null = null;
    let chargesVoucherId: string | null = null;

    if (input.autoReverseVoucher) {
      let partyLedgerId = input.partyLedgerId || null;
      let bankWasCredited = true;

      if (cheque.voucher_id) {
        const origEntries = db
          .prepare('SELECT ledger_id, type FROM voucher_entries WHERE voucher_id = ?')
          .all(cheque.voucher_id) as Array<{ ledger_id: string; type: 'Dr' | 'Cr' }>;
        const bankEntry = origEntries.find((e) => e.ledger_id === cheque.bank_ledger_id);
        if (bankEntry) {
          bankWasCredited = bankEntry.type === 'Cr';
        }
        if (!partyLedgerId) {
          const counter = origEntries.find((e) => e.ledger_id !== cheque.bank_ledger_id);
          partyLedgerId = counter?.ledger_id || null;
        }
        if (!partyLedgerId) {
          const origHdr = db
            .prepare('SELECT party_ledger_id FROM vouchers WHERE id = ?')
            .get(cheque.voucher_id) as { party_ledger_id: string | null } | undefined;
          partyLedgerId = origHdr?.party_ledger_id || null;
        }
      }

      if (partyLedgerId && partyLedgerId !== cheque.bank_ledger_id) {
        const partyRevType: 'Dr' | 'Cr' = bankWasCredited ? 'Cr' : 'Dr';
        const origBills = cheque.voucher_id
          ? (db
              .prepare(
                `SELECT ref_name, amount_paise, due_date
                 FROM bill_references
                 WHERE voucher_id = ? AND ledger_id = ?`
              )
              .all(cheque.voucher_id, partyLedgerId) as Array<{ ref_name: string; amount_paise: number; due_date: string | null }>)
          : [];
        const reversalBillRefs =
          origBills.length > 0
            ? origBills.map((b) => ({
                ledgerId: partyLedgerId!,
                refType: 'NewRef' as const,
                refName: `${b.ref_name} (Chq Bounce #${cheque.cheque_no})`,
                amountPaise: b.amount_paise,
                type: partyRevType,
                dueDate: b.due_date || undefined
              }))
            : [
                {
                  ledgerId: partyLedgerId,
                  refType: 'NewRef' as const,
                  refName: `CHQ-BOUNCE-${cheque.cheque_no}`,
                  amountPaise: cheque.amount_paise,
                  type: partyRevType
                }
              ];

        const revRes = postVoucher(db, {
          voucherTypeId: '',
          voucherType: 'Journal',
          date: bounceDate,
          referenceNo: cheque.cheque_no,
          partyLedgerId,
          narration: `Cheque bounce reversal for Chq #${cheque.cheque_no}: ${input.bounceReason}`,
          entries: [
            {
              ledgerId: cheque.bank_ledger_id,
              type: bankWasCredited ? 'Dr' : 'Cr',
              amountPaise: cheque.amount_paise
            },
            {
              ledgerId: partyLedgerId,
              type: partyRevType,
              amountPaise: cheque.amount_paise
            }
          ],
          billReferences: reversalBillRefs,
          performedBy: input.context?.userId
        });
        if (!revRes.success) {
          throw new Error(revRes.error || 'Failed to post cheque bounce reversal voucher.');
        }
        reversalVoucherId = revRes.voucherId || null;
      }
    }

    const chargesPaise = Math.round(input.bounceChargesPaise || 0);
    if (chargesPaise > 0) {
      if (!input.bankChargesLedgerId) {
        throw new Error('Bank charges ledger is required when bounce charges exceed 0.');
      }
      if (input.bankChargesLedgerId === cheque.bank_ledger_id) {
        throw new Error('Bank charges ledger cannot be the same as the bank ledger.');
      }
      const chgRes = postVoucher(db, {
        voucherTypeId: '',
        voucherType: 'Payment',
        date: bounceDate,
        referenceNo: cheque.cheque_no,
        narration: `Bank bounce charges for Chq #${cheque.cheque_no}: ${input.bounceReason}`,
        entries: [
          { ledgerId: input.bankChargesLedgerId, type: 'Dr', amountPaise: chargesPaise },
          { ledgerId: cheque.bank_ledger_id, type: 'Cr', amountPaise: chargesPaise }
        ],
        performedBy: input.context?.userId
      });
      if (!chgRes.success) {
        throw new Error(chgRes.error || 'Failed to post cheque bounce charges voucher.');
      }
      chargesVoucherId = chgRes.voucherId || null;
    }

    return {
      ...updatedCheque,
      reversalVoucherId,
      chargesVoucherId
    };
  });

  return tx();
}
