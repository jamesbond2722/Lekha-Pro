import { getDbBridge } from '../../services/dbBridge';
import type { Ledger, PluginSettings, Voucher } from '../../types';
import { formatDateToDisplay } from '../../utils/formatters';
import { getCompanyDisplayName } from '../../utils/companyDisplay';
import type { InvoiceTemplateStyle } from './invoiceTemplateStyles';

export type InvoicePrintPreset = 'clean_retail' | 'standard_gst' | 'detailed_statutory';
export type InvoicePageSize = 'a4_standard' | 'a4_compact' | 'a5' | 'thermal_80mm';

export interface InvoicePrintOptions {
  preset: InvoicePrintPreset;
  templateStyle?: InvoiceTemplateStyle;
  pageSize?: InvoicePageSize;
  showConsignee: boolean;
  showEmptyDispatchBoxes: boolean;
  showHsnSummary: boolean;
  showTaxRateColumns: boolean;
  showBankAndQr: boolean;
  showPreviousBalance: boolean;
  showDeclarationAndSignatory: boolean;
  irnMissingPrintMode?: 'WARN' | 'BLOCK';
}

export const INVOICE_PRINT_PREFS_KEY = 'invoice_print_prefs';

export const PRESET_LABELS: Record<InvoicePrintPreset, string> = {
  clean_retail: 'Clean Retail Bill',
  standard_gst: 'Standard GST Invoice',
  detailed_statutory: 'Detailed Dispatch'
};

export function getPresetOptions(
  preset: InvoicePrintPreset,
  pluginSettings?: Partial<PluginSettings> | null
): InvoicePrintOptions {
  const bankDefault = pluginSettings?.showBankOnInvoice !== false;
  if (preset === 'clean_retail') {
    return {
      preset,
      templateStyle: 'compact_retail',
      pageSize: 'a4_compact',
      showConsignee: false,
      showEmptyDispatchBoxes: false,
      showHsnSummary: false,
      showTaxRateColumns: false,
      showBankAndQr: bankDefault,
      showPreviousBalance: false,
      showDeclarationAndSignatory: true
    };
  }
  if (preset === 'detailed_statutory') {
    return {
      preset,
      templateStyle: 'classic_gst',
      pageSize: 'a4_standard',
      showConsignee: true,
      showEmptyDispatchBoxes: true,
      showHsnSummary: true,
      showTaxRateColumns: true,
      showBankAndQr: bankDefault,
      showPreviousBalance: true,
      showDeclarationAndSignatory: true,
      irnMissingPrintMode: 'WARN'
    };
  }
  return {
    preset: 'standard_gst',
    templateStyle: 'classic_gst',
    pageSize: 'a4_standard',
    showConsignee: true,
    showEmptyDispatchBoxes: false,
    showHsnSummary: true,
    showTaxRateColumns: true,
    showBankAndQr: bankDefault,
    showPreviousBalance: false,
    showDeclarationAndSignatory: true,
    irnMissingPrintMode: 'WARN'
  };
}

export async function loadInvoicePrintPrefs(
  pluginSettings?: Partial<PluginSettings> | null
): Promise<InvoicePrintOptions> {
  const fallback = getPresetOptions('standard_gst', pluginSettings);
  const db = getDbBridge();
  if (!db) return fallback;
  try {
    let parsed: Partial<InvoicePrintOptions> | null = null;
    if (db.getPrintDefaults) {
      const defRes = await db.getPrintDefaults('taxInvoice');
      if (defRes?.success && defRes.config && Object.keys(defRes.config).length > 0) {
        parsed = defRes.config as Partial<InvoicePrintOptions>;
      }
    }
    if (!parsed && db.getAppSettings) {
      const res = await db.getAppSettings();
      const raw = res?.success && res.data ? res.data[INVOICE_PRINT_PREFS_KEY] : null;
      if (raw) parsed = JSON.parse(raw) as Partial<InvoicePrintOptions>;
    }
    if (!parsed) return fallback;
    const preset: InvoicePrintPreset =
      parsed.preset === 'clean_retail' || parsed.preset === 'detailed_statutory'
        ? parsed.preset
        : 'standard_gst';
    const templateStyle: InvoiceTemplateStyle =
      parsed.templateStyle === 'modern_executive' || parsed.templateStyle === 'compact_retail'
        ? parsed.templateStyle
        : 'classic_gst';
    return {
      preset,
      templateStyle,
      showConsignee: typeof parsed.showConsignee === 'boolean' ? parsed.showConsignee : fallback.showConsignee,
      showEmptyDispatchBoxes:
        typeof parsed.showEmptyDispatchBoxes === 'boolean'
          ? parsed.showEmptyDispatchBoxes
          : fallback.showEmptyDispatchBoxes,
      showHsnSummary: typeof parsed.showHsnSummary === 'boolean' ? parsed.showHsnSummary : fallback.showHsnSummary,
      showTaxRateColumns:
        typeof parsed.showTaxRateColumns === 'boolean' ? parsed.showTaxRateColumns : fallback.showTaxRateColumns,
      showBankAndQr: typeof parsed.showBankAndQr === 'boolean' ? parsed.showBankAndQr : bankDefaultFallback(pluginSettings),
      showPreviousBalance:
        typeof parsed.showPreviousBalance === 'boolean' ? parsed.showPreviousBalance : fallback.showPreviousBalance,
      showDeclarationAndSignatory:
        typeof parsed.showDeclarationAndSignatory === 'boolean'
          ? parsed.showDeclarationAndSignatory
          : fallback.showDeclarationAndSignatory,
      irnMissingPrintMode:
        parsed.irnMissingPrintMode === 'BLOCK' ? 'BLOCK' : 'WARN'
    };
  } catch {
    return fallback;
  }
}

function bankDefaultFallback(pluginSettings?: Partial<PluginSettings> | null): boolean {
  return pluginSettings?.showBankOnInvoice !== false;
}

export async function saveInvoicePrintPrefs(options: InvoicePrintOptions): Promise<boolean> {
  const db = getDbBridge();
  if (!db) return false;
  let saved = false;
  try {
    if (db.savePrintDefaults) {
      const res = await db.savePrintDefaults('taxInvoice', options as unknown as Record<string, unknown>);
      if (res?.success) saved = true;
    }
    if (db.setAppSetting) {
      await db.setAppSetting(INVOICE_PRINT_PREFS_KEY, JSON.stringify(options));
      saved = true;
    }
  } catch {
    // Non-blocking UI preference write
  }
  return saved;
}

export async function resetInvoicePrintPrefs(
  pluginSettings?: Partial<PluginSettings> | null
): Promise<InvoicePrintOptions> {
  const fallback = getPresetOptions('standard_gst', pluginSettings);
  const db = getDbBridge();
  try {
    if (db?.savePrintDefaults) {
      await db.savePrintDefaults('taxInvoice', null);
    }
    if (db?.setAppSetting) {
      await db.setAppSetting(INVOICE_PRINT_PREFS_KEY, '');
    }
  } catch {
    // Non-blocking reset
  }
  return fallback;
}

export interface DispatchMetaCell {
  label: string;
  value: string;
}

/**
 * Builds right-hand commercial & dispatch cells for invoices.
 * When `includeEmpty` is false (default), empty `-` fields are omitted so retail bills stay calm.
 */
export function getVisibleDispatchCells(
  vch: Voucher,
  refLabel: string,
  partyState: string,
  includeEmpty: boolean
): DispatchMetaCell[] {
  const all: Array<DispatchMetaCell & { populated: boolean }> = [
    { label: 'Delivery Note', value: vch.sourceVoucherId || '-', populated: Boolean(vch.sourceVoucherId) },
    { label: 'Mode/Terms of Payment', value: vch.instrumentType || '-', populated: Boolean(vch.instrumentType) },
    { label: refLabel, value: vch.referenceNo || 'None', populated: Boolean(vch.referenceNo && vch.referenceNo !== 'None') },
    {
      label: 'Other References',
      value: vch.referenceDate ? formatDateToDisplay(vch.referenceDate) : '-',
      populated: Boolean(vch.referenceDate)
    },
    { label: "Buyer's Order No.", value: vch.sourceVoucherId || '-', populated: Boolean(vch.sourceVoucherId) },
    {
      label: 'Dated',
      value: vch.referenceDate ? formatDateToDisplay(vch.referenceDate) : '-',
      populated: Boolean(vch.referenceDate)
    },
    { label: 'Dispatch Doc No. / E-Way', value: vch.ewayBillNo || '-', populated: Boolean(vch.ewayBillNo) },
    {
      label: 'Delivery Note Date',
      value: vch.ewayBillDate ? formatDateToDisplay(vch.ewayBillDate) : '-',
      populated: Boolean(vch.ewayBillDate)
    },
    { label: 'Dispatched through', value: vch.transporterId || '-', populated: Boolean(vch.transporterId) },
    { label: 'Destination', value: partyState || '-', populated: Boolean(partyState) },
    {
      label: 'Terms of Delivery',
      value: vch.vehicleNumber ? `Vehicle: ${vch.vehicleNumber}` : partyState ? `Place of Supply: ${partyState}` : '-',
      populated: Boolean(vch.vehicleNumber || partyState)
    }
  ];

  return (includeEmpty ? all : all.filter((c) => c.populated)).map(({ label, value }) => ({ label, value }));
}

/**
 * Signed previous party receivable balance (in paise, positive = customer owes before this bill)
 * computed exclusively from integer paise opening balances + posted vouchers prior to this voucher.
 */
export function computePartyPreviousBalancePaise(
  vch: Voucher,
  ledgers: Ledger[],
  vouchers: Voucher[]
): number | null {
  if (!vch.partyLedgerId) return null;
  const partyLedger = ledgers.find((l) => l.id === vch.partyLedgerId);
  if (!partyLedger) return null;

  let balancePaise =
    (partyLedger.openingBalancePaise || 0) * (partyLedger.openingBalanceType === 'Cr' ? -1 : 1);

  for (const item of vouchers) {
    if (item.isCancelled || item.id === vch.id) continue;
    if (item.date > vch.date) continue;
    if (item.date === vch.date && (item.voucherNumber || '') >= (vch.voucherNumber || '')) continue;
    for (const ent of item.entries || []) {
      if (ent.ledgerId !== partyLedger.id) continue;
      balancePaise += ent.type === 'Dr' ? ent.amountPaise : -ent.amountPaise;
    }
  }
  return balancePaise;
}
