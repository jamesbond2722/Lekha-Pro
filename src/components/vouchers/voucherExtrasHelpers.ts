import {
  AccountGroup,
  Ledger,
  StockEntry,
  StockItem,
  Voucher,
  VoucherBillRef,
  VoucherCharge,
  VoucherCostCentreAlloc,
  VoucherEntry,
  VoucherType
} from '../../types';

export { createStockEntryFromItem, computeUpdatedStockEntry } from './voucherStockItemHelper';
import { generateId } from '../../utils/formatters';
import { appendCashBuyerTag } from '../../shared/cashBuyerHelper';
import { calculateGst } from '../../services/accounting';
import { extractImportedTaxSummary } from './voucherImportedTaxHelper';

export function isBillWiseLedger(
  ledgerId: string,
  ledgers: Ledger[],
  groups: AccountGroup[]
): boolean {
  const led = ledgers.find((l) => l.id === ledgerId);
  if (!led) return false;
  const grp = groups.find((g) => g.id === led.groupId);
  const gName = (led.groupName || grp?.name || led.groupId || '').toLowerCase();
  return gName.includes('debtor') || gName.includes('creditor');
}

export function buildAutoBillRefsIfNeeded(opts: {
  activeType: VoucherType;
  partyLedgerId: string;
  entries: Array<{ ledgerId: string; type: 'Dr' | 'Cr'; amountPaise: number }>;
  existingBills: VoucherBillRef[];
  voucherNumber: string;
  referenceNo: string;
  voucherDate: string;
  ledgers: Ledger[];
  groups: AccountGroup[];
}): VoucherBillRef[] {
  if (opts.existingBills.length > 0) return opts.existingBills;

  const isInvoice = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(opts.activeType);
  if (!isInvoice || !opts.partyLedgerId) return [];
  if (!isBillWiseLedger(opts.partyLedgerId, opts.ledgers, opts.groups)) return [];

  const partyEntry = opts.entries.find((e) => e.ledgerId === opts.partyLedgerId && e.amountPaise > 0);
  if (!partyEntry) return [];

  const led = opts.ledgers.find((l) => l.id === opts.partyLedgerId);
  const refName = opts.referenceNo.trim() || opts.voucherNumber.trim() || `BILL-${opts.voucherDate}`;
  let dueDate: string | undefined;
  if (led?.creditPeriodDays && led.creditPeriodDays > 0) {
    const dt = new Date(opts.voucherDate);
    dt.setDate(dt.getDate() + led.creditPeriodDays);
    dueDate = dt.toISOString().slice(0, 10);
  }

  return [
    {
      ledgerId: opts.partyLedgerId,
      refType: 'NewRef',
      refName,
      amountPaise: partyEntry.amountPaise,
      type: partyEntry.type,
      dueDate
    }
  ];
}

export const NON_ACCOUNTING_STOCK_TYPES = [
  'Stock Journal',
  'Physical Stock',
  'Delivery Note',
  'Receipt Note',
  'Rejections In',
  'Rejections Out',
  'Material In',
  'Material Out',
  'Sales Order',
  'Purchase Order',
  'Quotation',
  'Proforma Invoice'
];

export function buildVoucherPayload(opts: {
  editingVoucherId?: string;
  companyId: string;
  voucherNumber: string;
  activeType: VoucherType;
  voucherDate: string;
  referenceNo: string;
  isOptional: boolean;
  isPostDated?: boolean;
  instrumentType?: string;
  chequeDate?: string;
  bankName?: string;
  acPayee?: boolean;
  partyLedgerId: string;
  sourceVoucherId?: string;
  transporterId?: string;
  vehicleNumber?: string;
  distanceKm?: string;
  ewayBillNo?: string;
  currencyCode?: string;
  exchangeRatePaise?: number;
  foreignTotalCents?: number;
  isInterState: boolean;
  isTaxInclusive?: boolean;
  isReverseCharge?: boolean;
  narration: string;
  cashBuyerName?: string;
  cashBuyerPhone?: string;
  cashBuyerGstin?: string;
  entries: VoucherEntry[];
  stockEntries: StockEntry[];
  billReferences: VoucherBillRef[];
  charges: VoucherCharge[];
  costCentres: VoucherCostCentreAlloc[];
  tdsDeduction?: Voucher['tdsDeduction'];
  roundOffPaise: number;
  invoiceMode: 'item' | 'accounting';
  totalDrPaise: number;
  ledgers: Ledger[];
  groups: AccountGroup[];
}): Voucher {
  let subtotalPaise = 0;
  let cgstTotalPaise = 0;
  let sgstTotalPaise = 0;
  let igstTotalPaise = 0;

  if (opts.stockEntries.length > 0) {
    for (const se of opts.stockEntries) {
      subtotalPaise += se.amountPaise;
      cgstTotalPaise += se.cgstPaise;
      sgstTotalPaise += se.sgstPaise;
      igstTotalPaise += se.igstPaise;
    }
    for (const chg of opts.charges) {
      if (chg.taxableFlag && chg.gstRateBp && chg.amountPaise) {
        const t = calculateGst(Math.abs(chg.amountPaise), chg.gstRateBp / 100, opts.isInterState);
        const s = chg.amountPaise >= 0 ? 1 : -1;
        cgstTotalPaise = Math.max(0, cgstTotalPaise + s * t.cgstPaise);
        sgstTotalPaise = Math.max(0, sgstTotalPaise + s * t.sgstPaise);
        igstTotalPaise = Math.max(0, igstTotalPaise + s * t.igstPaise);
      }
    }
  } else {
    subtotalPaise = opts.totalDrPaise;
  }
  const isSmartInvoiceContent = opts.stockEntries.length > 0 || opts.charges.length > 0;
  let effectiveRoundOffPaise = isSmartInvoiceContent ? opts.roundOffPaise : 0;
  if (cgstTotalPaise + sgstTotalPaise + igstTotalPaise === 0) {
    const fallbackTax = extractImportedTaxSummary(opts.activeType, opts.entries, opts.stockEntries, opts.ledgers);
    if (fallbackTax) {
      for (const tl of fallbackTax.taxLines) {
        if (tl.kind === 'cgst') cgstTotalPaise += tl.amountPaise;
        else if (tl.kind === 'sgst') sgstTotalPaise += tl.amountPaise;
        else if (tl.kind === 'igst') igstTotalPaise += tl.amountPaise;
      }
      if (!effectiveRoundOffPaise && fallbackTax.roundOffSignedPaise) {
        effectiveRoundOffPaise = fallbackTax.roundOffSignedPaise;
      }
    }
  }

  const party = opts.ledgers.find((l) => l.id === opts.partyLedgerId);
  const partyEntry = party ? opts.entries.find((e) => e.ledgerId === party.id) : undefined;
  const stockSumPaise = opts.stockEntries.reduce((s, se) => s + (se.totalPaise || se.amountPaise || 0), 0);
  const invoiceTotalPaise =
    isSmartInvoiceContent && partyEntry && partyEntry.amountPaise > 0
      ? partyEntry.amountPaise
      : opts.totalDrPaise > 0
        ? opts.totalDrPaise
        : stockSumPaise;
  const finalBills = buildAutoBillRefsIfNeeded({
    activeType: opts.activeType,
    partyLedgerId: opts.partyLedgerId,
    entries: opts.entries,
    existingBills: opts.billReferences,
    voucherNumber: opts.voucherNumber,
    referenceNo: opts.referenceNo,
    voucherDate: opts.voucherDate,
    ledgers: opts.ledgers,
    groups: opts.groups
  });

  return {
    id: opts.editingVoucherId || generateId('vch'),
    companyId: opts.companyId,
    voucherNumber: opts.voucherNumber.trim(),
    voucherType: opts.activeType,
    date: opts.voucherDate,
    referenceNo: opts.referenceNo.trim() || undefined,
    isOptional: opts.isOptional,
    isPostDated: Boolean(opts.isPostDated),
    instrumentType: opts.instrumentType,
    chequeNo: opts.instrumentType === 'Cheque' && opts.referenceNo.trim() ? opts.referenceNo.trim() : undefined,
    chequeDate: opts.chequeDate?.trim() || undefined,
    bankName: opts.bankName?.trim() || undefined,
    acPayee: opts.acPayee !== false,
    partyLedgerId: party?.id,
    partyName: party?.name,
    sourceVoucherId: opts.sourceVoucherId,
    transporterId: opts.transporterId?.trim() || undefined,
    vehicleNumber: opts.vehicleNumber?.trim().toUpperCase() || undefined,
    distanceKm: opts.distanceKm ? Number(opts.distanceKm) || undefined : undefined,
    ewayBillNo: opts.ewayBillNo?.trim() || undefined,
    currencyCode: opts.currencyCode || 'INR',
    exchangeRatePaise: opts.exchangeRatePaise || 100,
    foreignTotalCents: opts.foreignTotalCents || 0,
    partyGstin: party?.gstin,
    partyState: party?.state,
    partyStateCode: party?.stateCode,
    isInterState: opts.isInterState,
    isTaxInclusive: Boolean(opts.isTaxInclusive),
    isReverseCharge: Boolean(opts.isReverseCharge),
    narration: appendCashBuyerTag(opts.narration, {
      name: opts.cashBuyerName,
      phone: opts.cashBuyerPhone,
      gstin: opts.cashBuyerGstin
    }),
    entries: opts.entries,
    stockEntries: opts.stockEntries.length > 0 ? opts.stockEntries : undefined,
    billReferences: finalBills.length > 0 ? finalBills : undefined,
    charges: opts.charges.length > 0 ? opts.charges : undefined,
    costCentres: opts.costCentres.length > 0 ? opts.costCentres : undefined,
    tdsDeduction: opts.tdsDeduction,
    subtotalPaise,
    cgstTotalPaise,
    sgstTotalPaise,
    igstTotalPaise,
    roundOffPaise: effectiveRoundOffPaise,
    totalAmountPaise: invoiceTotalPaise,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
