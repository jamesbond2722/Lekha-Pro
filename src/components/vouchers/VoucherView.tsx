import React from 'react';
import { useApp } from '../../context/AppContext';
import { useVoucherForm } from './useVoucherForm';
import { VoucherHeader } from './VoucherHeader';
import { VoucherStockGrid } from './VoucherStockGrid';
import { VoucherVisualGrid } from './VoucherVisualGrid';
import { VoucherLedgerGrid } from './VoucherLedgerGrid';
import { VoucherFooter } from './VoucherFooter';
import { DiscardDraftModal } from './DiscardDraftModal';
import { VoucherSavedPrompt } from './VoucherSavedPrompt';

export const VoucherView: React.FC = () => {
  const { voucherDraft, forceCloseVoucherTab, currentDate } = useApp();
  const form = useVoucherForm();
  const { activeType, isVisualMode } = form;

  const isStockVoucher = 
    activeType === 'Sales' || 
    activeType === 'Purchase' || 
    activeType === 'Credit Note' || 
    activeType === 'Debit Note';

  return (
    <div className="flex-1 flex flex-col bg-[#0A192F] overflow-hidden text-slate-100">
      <div className="flex-1 flex flex-col m-2 md:m-4 bg-[#0E2034] border border-[#23456C] rounded-xl shadow-xl overflow-hidden">
        {/* Top Header */}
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

      {/* Discard Confirmation Modal */}
      <DiscardDraftModal
        isOpen={voucherDraft.showDiscardConfirm}
        onConfirmDiscard={() => {
          forceCloseVoucherTab();
        }}
        onCancel={() => {
          voucherDraft.setShowDiscardConfirm(false);
        }}
      />

      {/* Post-Save Prompt Modal */}
      <VoucherSavedPrompt
        isOpen={voucherDraft.showSavedPrompt}
        voucherType={voucherDraft.draft.activeType}
        voucherNumber={voucherDraft.draft.voucherNumber}
        onNewVoucher={() => {
          voucherDraft.resetDraft(voucherDraft.draft.activeType, currentDate);
        }}
        onClose={() => {
          forceCloseVoucherTab();
        }}
      />
    </div>
  );
};
