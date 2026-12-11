import { checkTdsTcsApplicability } from '../../shared/tdsTcsApplicability';
import type { Company, Ledger, PluginSettings, StockEntry, Voucher, VoucherEntry } from '../../types';

export function evaluateVoucherSaveTdsWarning(opts: {
  activeType: string;
  partyLedgerId: string;
  voucherDate: string;
  entries: VoucherEntry[];
  stockEntries: StockEntry[];
  ledgers: Ledger[];
  vouchers: Voucher[];
  activeCompany: Company | null | undefined;
  pluginSettings: Partial<PluginSettings> | undefined;
  tdsDeduction?: Voucher['tdsDeduction'];
}): string | null {
  if (opts.pluginSettings?.warnTdsBeforeSave === false) return null;
  if (opts.tdsDeduction && opts.tdsDeduction.tdsPaise > 0) return null;
  if (!['Purchase', 'Journal', 'Payment'].includes(opts.activeType)) return null;

  const crParty = opts.entries.find((e) => e.type === 'Cr' && e.amountPaise > 0 && !opts.ledgers.find((l) => l.id === e.ledgerId)?.isBankOrCash);
  const drParty = opts.entries.find((e) => e.type === 'Dr' && e.amountPaise > 0 && !opts.ledgers.find((l) => l.id === e.ledgerId)?.isBankOrCash);
  const targetPartyId = opts.partyLedgerId || crParty?.ledgerId || drParty?.ledgerId || '';
  const party = opts.ledgers.find((l) => l.id === targetPartyId);
  if (!party) return null;

  const basePaise =
    opts.stockEntries.length > 0
      ? opts.stockEntries.reduce((s, se) => s + (se.amountPaise || 0), 0)
      : opts.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);
  if (basePaise <= 0) return null;

  const ytdPaise = opts.vouchers
    .filter((v) => !v.isCancelled && !v.isOptional && v.partyLedgerId === targetPartyId && v.voucherType === opts.activeType)
    .reduce((s, v) => s + (v.subtotalPaise || v.totalAmountPaise || 0), 0);

  const panValid = Boolean(party.pan && party.pan.trim().length === 10 && party.panStatus === 'valid');
  const sectionCode = opts.activeType === 'Purchase' ? '194Q' : '194C';
  const res = checkTdsTcsApplicability({
    sectionCode,
    voucherDate: opts.voucherDate,
    billAmountPaise: basePaise,
    partyYtdPaise: ytdPaise,
    deducteeType: party.deducteeType,
    panValid,
    deductorEntityType: opts.activeCompany?.entityType,
    deductorTurnoverBand: opts.pluginSettings?.turnoverBand,
    taxAuditPrevYear: opts.pluginSettings?.taxAuditPrevYear
  });

  if (!res.applicable) return null;
  return `TDS applies on this bill (${res.message}) and is not deducted. Save anyway?`;
}
