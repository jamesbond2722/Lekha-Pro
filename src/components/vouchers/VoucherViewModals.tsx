import React from 'react';
import { BillAllocationModal } from './BillAllocationModal';
import { CostCentreModal } from './CostCentreModal';
import { DiscardDraftModal } from './DiscardDraftModal';
import { VoucherSavedPrompt } from './VoucherSavedPrompt';
import { VoucherControlWarningModal } from './VoucherControlWarningModal';
import { RecurringVouchersModal } from './RecurringVouchersModal';
import { ItcCheckDialog } from './ItcCheckDialog';
import { CapitalGoodsChoiceDialog } from './CapitalGoodsChoiceDialog';

interface VoucherViewModalsProps {
  form: any;
  voucherDraft: any;
  currentDate: string;
  forceCloseVoucherTab: () => void;
  setPrintMode: (m: any) => void;
  setPrintVoucher: (v: any) => void;
  billModalIdx: number | null;
  setBillModalIdx: (v: number | null) => void;
  ccModalIdx: number | null;
  setCcModalIdx: (v: number | null) => void;
  isRecurringOpen: boolean;
  setIsRecurringOpen: (v: boolean) => void;
  purchaseItcEval: any;
  itcDialogOpen: boolean;
  setItcDialogOpen: (v: boolean) => void;
  capGoodsDialogOpen: boolean;
  setCapGoodsDialogOpen: (v: boolean) => void;
}

export const VoucherViewModals: React.FC<VoucherViewModalsProps> = ({
  form,
  voucherDraft,
  currentDate,
  forceCloseVoucherTab,
  setPrintMode,
  setPrintVoucher,
  billModalIdx,
  setBillModalIdx,
  ccModalIdx,
  setCcModalIdx,
  isRecurringOpen,
  setIsRecurringOpen,
  purchaseItcEval,
  itcDialogOpen,
  setItcDialogOpen,
  capGoodsDialogOpen,
  setCapGoodsDialogOpen
}) => {
  const activeBillEntry =
    billModalIdx !== null && Array.isArray(form.entries)
      ? form.entries[billModalIdx] || form.entries.find((e: any) => e.ledgerId === form.partyLedgerId)
      : undefined;
  const activeCcEntry =
    ccModalIdx !== null && Array.isArray(form.entries) ? form.entries[ccModalIdx] : undefined;

  return (
    <>
      {activeBillEntry && (
        <BillAllocationModal
          isOpen={billModalIdx !== null}
          onClose={() => setBillModalIdx(null)}
          ledgerId={activeBillEntry.ledgerId}
          ledgerName={activeBillEntry.ledgerName || 'Party'}
          entryType={activeBillEntry.type}
          entryAmountPaise={activeBillEntry.amountPaise}
          voucherDate={form.voucherDate}
          defaultRefName={form.referenceNo || form.voucherNumber || `BILL-${form.voucherDate}`}
          excludeVoucherId={form.editingVoucherId}
          existingRefs={(form.billReferences || []).filter(
            (b: any) => !b.ledgerId || b.ledgerId === activeBillEntry.ledgerId
          )}
          onSaveRefs={(refs) => {
            const others = (form.billReferences || []).filter(
              (b: any) => b.ledgerId && b.ledgerId !== activeBillEntry.ledgerId
            );
            form.setBillReferences([...others, ...refs]);
          }}
        />
      )}

      {activeCcEntry && ccModalIdx !== null && (
        <CostCentreModal
          isOpen={true}
          onClose={() => setCcModalIdx(null)}
          entryIndex={ccModalIdx}
          ledgerName={activeCcEntry.ledgerName}
          entryAmountPaise={activeCcEntry.amountPaise}
          existingAllocs={(form.costCentres || []).filter((c: any) => c.entryIndex === ccModalIdx)}
          onSaveAllocs={(allocs) => {
            const others = (form.costCentres || []).filter((c: any) => c.entryIndex !== ccModalIdx);
            form.setCostCentres([...others, ...allocs]);
          }}
        />
      )}

      <DiscardDraftModal
        isOpen={voucherDraft.showDiscardConfirm}
        onConfirmDiscard={() => forceCloseVoucherTab()}
        onCancel={() => voucherDraft.setShowDiscardConfirm(false)}
      />

      <VoucherSavedPrompt
        isOpen={voucherDraft.showSavedPrompt}
        voucherType={voucherDraft.draft.activeType}
        voucherNumber={voucherDraft.draft.voucherNumber}
        savedVoucher={voucherDraft.lastSavedVoucher}
        onAlterVoucher={(v) => {
          forceCloseVoucherTab();
          form.openVoucherModal?.(v.voucherType, { ...v, _alterMode: true } as any);
        }}
        onPrint={(mode) => {
          if (voucherDraft.lastSavedVoucher) {
            setPrintMode(mode);
            setPrintVoucher(voucherDraft.lastSavedVoucher);
            forceCloseVoucherTab();
          }
        }}
        onNewVoucher={() => voucherDraft.resetDraft(voucherDraft.draft.activeType, currentDate)}
        onClose={() => forceCloseVoucherTab()}
      />

      <VoucherControlWarningModal
        issues={form.pendingControlIssues || []}
        hasBlockingIssue={Boolean(form.hasBlockingControlIssue)}
        onDismiss={() => form.dismissControlIssues?.()}
        onProceed={() => void form.confirmControlOverride?.()}
      />

      {purchaseItcEval && (
        <ItcCheckDialog
          isOpen={itcDialogOpen}
          lines={purchaseItcEval.lines}
          onConfirmDecisions={() => {
            setItcDialogOpen(false);
            void form.handleSave();
          }}
          onBackToVoucher={() => setItcDialogOpen(false)}
        />
      )}

      {purchaseItcEval && purchaseItcEval.lines[0] && (
        <CapitalGoodsChoiceDialog
          isOpen={capGoodsDialogOpen}
          assetLedgerName={purchaseItcEval.lines[0].ledgerName}
          taxableCostPaise={purchaseItcEval.lines[0].taxablePaise}
          gstAmountPaise={purchaseItcEval.lines[0].totalGstPaise}
          itBlockRateBp={1500}
          onConfirmChoice={() => {
            setCapGoodsDialogOpen(false);
            void form.handleSave();
          }}
          onCancel={() => setCapGoodsDialogOpen(false)}
        />
      )}

      <RecurringVouchersModal
        isOpen={isRecurringOpen}
        onClose={() => setIsRecurringOpen(false)}
        currentDraft={voucherDraft.draft}
      />
    </>
  );
};
