import React from 'react';
import { useApp } from '../../context/AppContext';
import { Voucher, VoucherType } from '../../types';
import { useVoucherForm } from './useVoucherForm';
import { VoucherHeader } from './VoucherHeader';
import { VoucherStockGrid } from './VoucherStockGrid';
import { VoucherVisualGrid } from './VoucherVisualGrid';
import { VoucherLedgerGrid } from './VoucherLedgerGrid';
import { VoucherFooter } from './VoucherFooter';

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
  const { activeType, isVisualMode } = form;

  const isStockVoucher = activeType === 'Sales' || activeType === 'Purchase';

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-[#0E2034] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden text-slate-100">
        <VoucherHeader form={form} />

        {/* Voucher Main Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isStockVoucher ? (
            <VoucherStockGrid form={form} />
          ) : isVisualMode ? (
            <VoucherVisualGrid form={form} />
          ) : (
            <VoucherLedgerGrid form={form} />
          )}

          <VoucherFooter form={form} />
        </div>
      </div>
    </div>
  );
};
