import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { BlockedItcRegisterView, type BlockedItcRegisterRow } from './BlockedItcRegisterView';
import { suggestLedgerItcNature } from '../../../electron/engine/gst/purchaseItcCheckEngine';

export const BlockedItcRegisterContainer: React.FC = () => {
  const { vouchers = [], ledgers = [], openVoucherModal } = useApp();

  const rows = useMemo<BlockedItcRegisterRow[]>(() => {
    const out: BlockedItcRegisterRow[] = [];
    for (const v of vouchers) {
      if (v.isCancelled || v.voucherType !== 'Purchase') continue;
      for (const e of v.entries || []) {
        if (e.type !== 'Dr') continue;
        const led = ledgers.find((l) => l.id === e.ledgerId);
        if (!led) continue;
        const nature = suggestLedgerItcNature(led.name, led.groupName || '');
        if (!nature.startsWith('ineligible_')) continue;
        const gstAmt = (v.cgstTotalPaise || 0) + (v.sgstTotalPaise || 0) + (v.igstTotalPaise || 0);
        out.push({
          id: `${v.id}_${e.ledgerId}`,
          date: v.date,
          voucherNumber: v.voucherNumber,
          partyName: v.partyName || 'Supplier',
          ledgerName: led.name,
          decision: 'expense_gst',
          reasonCode: nature.toUpperCase(),
          taxablePaise: Math.max(0, e.amountPaise - gstAmt),
          gstPaise: gstAmt,
        });
      }
    }
    return out;
  }, [vouchers, ledgers]);

  return (
    <BlockedItcRegisterView
      rows={rows}
      onOpenVoucher={(voucherNumber) => {
        const found = vouchers.find((v) => v.voucherNumber === voucherNumber);
        if (found) openVoucherModal(found.voucherType, found);
      }}
    />
  );
};
