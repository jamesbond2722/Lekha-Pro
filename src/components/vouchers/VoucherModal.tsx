import React from 'react';
import { useApp } from '../../context/AppContext';
import { Voucher, VoucherType } from '../../types';
import { useVoucherForm } from './useVoucherForm';
import { VoucherHeader } from './VoucherHeader';
import { VoucherStockGrid } from './VoucherStockGrid';
import { VoucherVisualGrid } from './VoucherVisualGrid';
import { VoucherLedgerGrid } from './VoucherLedgerGrid';
import { VoucherFooter } from './VoucherFooter';
import { ModalShell } from '../common/ModalShell';
import { useEscStack } from '../../hooks/useEscStack';

export const VoucherModal: React.FC = () => {
  const { 
    isVoucherModalOpen, 
    voucherModalType, 
    editingVoucher, 
    closeVoucherModal 
  } = useApp();

  if (!isVoucherModalOpen) return null;

  return (
    <VoucherModalInner 
      voucherType={voucherModalType}
      editingVoucher={editingVoucher}
      onClose={closeVoucherModal}
    />
  );
};

const VoucherModalInner: React.FC<{
  voucherType: VoucherType;
  editingVoucher: Voucher | null;
  onClose: () => void;
}> = ({ voucherType, editingVoucher, onClose }) => {
  const form = useVoucherForm(voucherType, editingVoucher, onClose);
  useEscStack({ isDirty: Boolean(form.voucherDraft?.draft?.isDirty), onDiscard: onClose });
  const { activeType, isVisualMode } = form;

  const isStockVoucher =
    activeType === 'Sales' ||
    activeType === 'Purchase' ||
    activeType === 'Credit Note' ||
    activeType === 'Debit Note';
  const isMoneyFlowVoucher =
    activeType === 'Payment' ||
    activeType === 'Receipt' ||
    activeType === 'Contra';

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={`${activeType} Voucher`}
      maxWidthClass="max-w-5xl"
      overlayClassName="p-2"
      panelClassName="bg-app border-2 border-accent h-[94vh]"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
    >
      <VoucherHeader form={form} />

      {/* Voucher Main Body */}
      <div id="voucher-body-area" className="flex-1 overflow-y-auto p-2.5 md:p-3 space-y-2.5">
        {!isVisualMode || (!isStockVoucher && !isMoneyFlowVoucher) ? (
          <VoucherLedgerGrid form={form} />
        ) : isStockVoucher ? (
          <VoucherStockGrid form={form} />
        ) : (
          <VoucherVisualGrid form={form} />
        )}

        <VoucherFooter form={form} />
      </div>
    </ModalShell>
  );
};
