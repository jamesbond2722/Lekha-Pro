import { VoucherDraft } from '../../context/useVoucherDraft';
import { AccountGroup, Ledger, PluginSettings, Voucher } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { sortEntriesDebitFirst } from './voucherGridHelpers';
import { DoubleEntryValidation } from '../../services/accounting';
import { linkVouchers } from '../../services/voucherExtrasService';
import { buildVoucherPayload, NON_ACCOUNTING_STOCK_TYPES } from './voucherExtrasHelpers';
import { runVoucherControlChecks } from './voucherControlChecks';
import { appAlert } from '../../utils/appDialog';

let voucherSaveInFlight = false;

export function isVoucherSaveBusy(): boolean {
  return voucherSaveInFlight;
}

export async function runVoucherSaveWorkflow(opts: {
  draft: VoucherDraft;
  validation: DoubleEntryValidation;
  companyId: string;
  ledgers: Ledger[];
  groups: AccountGroup[];
  pluginSettings?: PluginSettings;
  negativeStockMode?: string;
  saveVoucher: (v: Voucher) => Promise<void>;
  onRequireControlOverride: (issues: any[], onProceed: () => Promise<void>) => void;
  onSavedSuccess: (saved: Voucher) => void;
}): Promise<void> {
  if (voucherSaveInFlight) return;
  voucherSaveInFlight = true;
  try {
    await executeVoucherSaveWorkflow(opts);
  } finally {
    voucherSaveInFlight = false;
  }
}

async function executeVoucherSaveWorkflow(opts: {
  draft: VoucherDraft;
  validation: DoubleEntryValidation;
  companyId: string;
  ledgers: Ledger[];
  groups: AccountGroup[];
  pluginSettings?: PluginSettings;
  negativeStockMode?: string;
  saveVoucher: (v: Voucher) => Promise<void>;
  onRequireControlOverride: (issues: any[], onProceed: () => Promise<void>) => void;
  onSavedSuccess: (saved: Voucher) => void;
}): Promise<void> {
  const { draft, validation, ledgers, groups, pluginSettings } = opts;
  if (draft.isDisplayMode) return;
  const isNonAccountingStock = NON_ACCOUNTING_STOCK_TYPES.includes(draft.activeType);

  if (isNonAccountingStock) {
    if (!draft.stockEntries.some((se) => se.qty > 0 || (se.amountPaise || 0) > 0)) {
      await appAlert('Please add at least one stock item with positive quantity.', 'Validation Error');
      return;
    }
  } else {
    if (!validation.isBalanced) {
      await appAlert(
        `Double-entry unbalanced! Debits: ${formatPaise(validation.totalDrPaise)} vs Credits: ${formatPaise(
          validation.totalCrPaise
        )}. Difference: ${formatPaise(validation.diffPaise)}`,
        'Unbalanced Voucher'
      );
      return;
    }
    if (validation.totalDrPaise === 0) {
      await appAlert('Voucher amount cannot be zero.', 'Validation Error');
      return;
    }
  }

  const newVoucher = buildVoucherPayload({
    editingVoucherId: draft.editingVoucherId,
    companyId: opts.companyId,
    voucherNumber: draft.voucherNumber,
    activeType: draft.activeType,
    voucherDate: draft.voucherDate,
    referenceNo: draft.referenceNo,
    isOptional: draft.isOptional,
    isPostDated: draft.isPostDated,
    instrumentType: draft.instrumentType,
    chequeDate: draft.chequeDate,
    bankName: draft.bankName,
    acPayee: draft.acPayee,
    partyLedgerId: draft.partyLedgerId,
    sourceVoucherId: draft.sourceVoucherId,
    transporterId: draft.transporterId,
    vehicleNumber: draft.vehicleNumber,
    distanceKm: draft.distanceKm,
    ewayBillNo: draft.ewayBillNo,
    currencyCode: draft.currencyCode,
    exchangeRatePaise: draft.exchangeRatePaise,
    foreignTotalCents: draft.foreignTotalCents,
    isInterState: draft.isInterState,
    isTaxInclusive: draft.isTaxInclusive,
    isReverseCharge: draft.isReverseCharge,
    narration: draft.narration,
    cashBuyerName: draft.cashBuyerName,
    cashBuyerPhone: draft.cashBuyerPhone,
    cashBuyerGstin: draft.cashBuyerGstin,
    entries: isNonAccountingStock ? [] : draft.entries,
    stockEntries: draft.stockEntries,
    billReferences: draft.billReferences,
    charges: draft.charges,
    costCentres: draft.costCentres,
    tdsDeduction: draft.tdsDeduction,
    roundOffPaise: draft.roundOffPaise,
    invoiceMode: draft.invoiceMode,
    totalDrPaise: validation.totalDrPaise,
    ledgers,
    groups
  });

  const commitSave = async () => {
    await opts.saveVoucher(newVoucher);
    if (draft.sourceVoucherId && !draft.editingVoucherId) {
      const qtyMilliMap: Record<string, number> = {};
      for (const se of draft.stockEntries) {
        const q = se.qtyMilli ?? Math.round((se.qty || 0) * 1000);
        qtyMilliMap[se.itemId] = (qtyMilliMap[se.itemId] || 0) + q;
      }
      await linkVouchers(draft.sourceVoucherId, newVoucher.id, qtyMilliMap).catch(() => {});
    }
    opts.onSavedSuccess(newVoucher);
  };

  const issues = await runVoucherControlChecks({
    activeType: draft.activeType,
    isOptional: draft.isOptional,
    partyLedgerId: draft.partyLedgerId,
    entries: sortEntriesDebitFirst(newVoucher.entries),
    stockEntries: draft.stockEntries,
    totalAmountPaise: newVoucher.totalAmountPaise || validation.totalDrPaise,
    ledgers,
    groups,
    warnNegativeBalance: pluginSettings?.warnNegativeBalance !== false,
    negativeStockMode: opts.negativeStockMode,
    enforceCreditLimit: pluginSettings?.enforceCreditLimit !== false,
    blockCreditLimit: Boolean(pluginSettings?.blockCreditLimit)
  });

  if (issues.length > 0) {
    opts.onRequireControlOverride(issues, commitSave);
    return;
  }

  await commitSave();
}
