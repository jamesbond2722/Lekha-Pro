import { appConfirm } from '../../utils/appDialog';
import { runVoucherSaveWorkflow } from './voucherSubmitHelper';
import { evaluateVoucherSaveTdsWarning } from './useTdsTcsGuard';

interface ExecuteVoucherSaveParams {
  draft: any;
  validation: any;
  activeCompany: any;
  ledgers: any[];
  groups: any[];
  vouchers: any[];
  pluginSettings: any;
  saveVoucher: any;
  controls: any;
  voucherDraft: any;
  onSavedCleanup?: () => Promise<void> | void;
}

/**
 * Phase 1B (F4.4 / F8.1):
 * Extracted from useVoucherForm.ts to keep files under 300 lines and replace
 * native native confirm with themed, keyboard-accessible appConfirm on ModalShell.
 */
export async function executeVoucherSaveFlow(params: ExecuteVoucherSaveParams): Promise<void> {
  const {
    draft,
    validation,
    activeCompany,
    ledgers,
    groups,
    vouchers,
    pluginSettings,
    saveVoucher,
    controls,
    voucherDraft,
    onSavedCleanup,
  } = params;

  if (draft.isDisplayMode) return;

  // Duplicate supplier invoice check on Purchase vouchers (D3)
  const cleanRef = String(draft.referenceNo || '').trim().toLowerCase();
  if (draft.activeType === 'Purchase' && draft.partyLedgerId && cleanRef) {
    const duplicateSupplierBill = (vouchers || []).find(
      (v) =>
        !v.isCancelled &&
        v.voucherType === 'Purchase' &&
        v.id !== draft.editingVoucherId &&
        v.partyLedgerId === draft.partyLedgerId &&
        String(v.referenceNo || '').trim().toLowerCase() === cleanRef,
    );
    if (duplicateSupplierBill) {
      const okDup = await appConfirm(
        `Possible duplicate purchase bill: Supplier invoice "${draft.referenceNo}" was already booked on ${duplicateSupplierBill.date} (Voucher ${duplicateSupplierBill.voucherNumber}). Proceed anyway?`,
        'Duplicate Purchase Invoice Warning',
      );
      if (!okDup) return;
    }
  }

  const tdsWarn = evaluateVoucherSaveTdsWarning({
    activeType: draft.activeType,
    partyLedgerId: draft.partyLedgerId,
    voucherDate: draft.voucherDate,
    entries: draft.entries,
    stockEntries: draft.stockEntries,
    ledgers,
    vouchers,
    activeCompany,
    pluginSettings,
    tdsDeduction: draft.tdsDeduction,
  });

  if (tdsWarn) {
    const proceed = await appConfirm(tdsWarn, 'TDS / TCS Compliance Check');
    if (!proceed) return;
  }

  await runVoucherSaveWorkflow({
    draft,
    validation,
    companyId: activeCompany?.id || '',
    ledgers,
    groups: groups || [],
    pluginSettings,
    negativeStockMode: activeCompany?.negativeStockMode || 'WARN',
    saveVoucher,
    onRequireControlOverride: controls.setPendingControlCheck,
    onSavedSuccess: (saved) => {
      voucherDraft.setLastSavedVoucher(saved);
      voucherDraft.setDraft((prev: any) => ({
        ...prev,
        voucherNumber: saved.voucherNumber || prev.voucherNumber,
        isDirty: false,
      }));
      voucherDraft.setShowSavedPrompt(true);
      void onSavedCleanup?.();
    },
  });
}
