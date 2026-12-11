import type { Company, PluginSettings, Voucher } from '../../types';

export function isIrnRequiredForVoucher(
  vch: Voucher,
  company?: Company | null,
  pluginSettings?: Partial<PluginSettings> | null
): boolean {
  if (vch.isCancelled) return false;
  if (vch.voucherType !== 'Sales' && vch.voucherType !== 'Credit Note' && vch.voucherType !== 'Debit Note') {
    return false;
  }
  const sellerGstin = (company?.gstin || '').trim();
  const buyerGstin = (vch.partyGstin || '').trim();
  const partyState = (vch.partyStateCode || '').trim();
  const isB2bOrSpecial = Boolean(buyerGstin && buyerGstin !== 'URP') || partyState === '96' || partyState === '97';
  if (!sellerGstin || !isB2bOrSpecial) return false;

  if (typeof (pluginSettings as any)?.eInvoiceOverride === 'boolean') {
    return Boolean((pluginSettings as any).eInvoiceOverride);
  }
  const turnoverBand = pluginSettings?.turnoverBand;
  if (turnoverBand === 'above_10cr') return true;
  if (turnoverBand === 'below_1cr') return false;
  return Boolean(vch.irn || (vch as any).irnQrCode);
}

export function getMissingIrnPolicyState(
  vch: Voucher | null,
  company: Company | null | undefined,
  pluginSettings: Partial<PluginSettings> | null | undefined,
  mode: 'WARN' | 'BLOCK' | undefined
): 'NONE' | 'WARN' | 'BLOCK' {
  if (!vch) return 'NONE';
  const isDraftOrProforma =
    vch.voucherType === 'Quotation' ||
    vch.voucherType === 'Proforma Invoice' ||
    Boolean(vch.isOptional);
  if (isDraftOrProforma) return 'NONE';
  const hasIrn = Boolean(String(vch.irn || '').trim() || String((vch as any).irnQrCode || '').trim());
  if (hasIrn) return 'NONE';
  if (!isIrnRequiredForVoucher(vch, company, pluginSettings)) return 'NONE';
  return mode === 'BLOCK' ? 'BLOCK' : 'WARN';
}
