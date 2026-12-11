import type { Company, Ledger, Voucher } from '../../types';
import {
  buildDynamicUpiUri,
  generateEmailInvoiceUrl,
  generateWhatsAppInvoiceUrl,
  openExternalShareUrl
} from '../../utils/voucherShareHelper';
import { formatDateToDisplay } from '../../utils/formatters';

import type { PreviewZoom } from './PrintPreviewToolbar';
import type { IndexedStockLine } from './InvoiceItemsTable';
import type { InvoicePageSize } from './invoiceOutputConfig';

export const ITEMS_PER_A4_PAGE = 25;
export const ITEMS_PER_A4_COMPACT_PAGE = 24;
export const ITEMS_PER_A5_PAGE = 8;

export const ZOOM_SCALE: Record<PreviewZoom, string> = {
  fit: '100%',
  '75': '75%',
  '100': '100%',
  '125': '125%'
};

export function paginateVoucherStockLines(
  entries: Voucher['stockEntries'],
  pageSize: InvoicePageSize = 'a4_standard'
): IndexedStockLine[][] {
  const list = entries || [];
  const limit =
    pageSize === 'a4_compact'
      ? ITEMS_PER_A4_COMPACT_PAGE
      : pageSize === 'a5'
      ? ITEMS_PER_A5_PAGE
      : ITEMS_PER_A4_PAGE;
  if (list.length <= limit) {
    return [list.map((se, index) => ({ se, index }))];
  }
  const pages: IndexedStockLine[][] = [];
  for (let i = 0; i < list.length; i += limit) {
    pages.push(list.slice(i, i + limit).map((se, offset) => ({ se, index: i + offset })));
  }
  return pages;
}

export type InvoiceTemplateStyle = 'classic_gst' | 'modern_executive' | 'compact_retail';

export const TEMPLATE_STYLE_ORDER: InvoiceTemplateStyle[] = [
  'classic_gst',
  'modern_executive',
  'compact_retail'
];

export const TEMPLATE_STYLE_LABELS: Record<InvoiceTemplateStyle, string> = {
  classic_gst: 'Classic GST',
  modern_executive: 'Modern Executive',
  compact_retail: 'Compact Retail'
};

export function getInvoicePageClass(
  style: InvoiceTemplateStyle,
  pageSize: InvoicePageSize = 'a4_standard'
): string {
  const sizeClass =
    pageSize === 'a5'
      ? 'max-w-[148mm] mx-auto p-3 text-[10px] leading-tight'
      : pageSize === 'a4_compact'
      ? 'p-3.5 text-[10.5px] leading-tight space-y-1.5'
      : '';
  if (style === 'modern_executive') {
    return `bg-white p-6 border border-black/80 rounded-sm shadow-md print:shadow-none space-y-3 font-sans ${sizeClass}`;
  }
  if (style === 'compact_retail') {
    return `bg-white p-3.5 border border-black shadow-sm print:shadow-none space-y-1.5 text-[11px] leading-tight ${sizeClass}`;
  }
  return `bg-white p-5 border-2 border-black shadow-md print:shadow-none space-y-2.5 print:break-inside-avoid ${sizeClass}`;
}

export function getInvoiceBannerClass(style: InvoiceTemplateStyle): string {
  if (style === 'modern_executive') {
    return 'flex justify-between items-center text-[10px] font-mono text-black bg-black/5 px-2.5 py-1 border-b-2 border-black';
  }
  if (style === 'compact_retail') {
    return 'flex justify-between items-center text-[10px] font-mono text-black/80 border-b border-black/30 pb-0.5';
  }
  return 'flex justify-between items-center text-[10px] font-mono text-black/70';
}

export function dispatchInvoiceWhatsAppShare(
  vch: Voucher,
  activeCompany: Company | null | undefined,
  ledgers: Ledger[],
  upiUri: string | null
): void {
  const party = ledgers.find((l) => l.id === vch.partyLedgerId);
  const url = generateWhatsAppInvoiceUrl({
    phone: party?.phone || '',
    customerName: vch.partyName || party?.name || 'Customer',
    invoiceNo: vch.voucherNumber,
    invoiceDate: formatDateToDisplay(vch.date),
    totalAmountPaise: vch.totalAmountPaise,
    companyName: activeCompany?.name || 'LekhaPro',
    upiUri: upiUri || undefined
  });
  openExternalShareUrl(url);
}

export function dispatchInvoiceEmailShare(
  vch: Voucher,
  activeCompany: Company | null | undefined,
  ledgers: Ledger[],
  upiUri: string | null
): void {
  const party = ledgers.find((l) => l.id === vch.partyLedgerId);
  const resolvedUpi =
    upiUri ||
    (activeCompany?.bankAccountNumber && activeCompany?.bankIfsc
      ? buildDynamicUpiUri({
          upiId: `${activeCompany.bankAccountNumber}@${activeCompany.bankIfsc.slice(0, 4).toLowerCase()}.ifsc.npci`,
          payeeName: activeCompany.name,
          amountPaise: vch.totalAmountPaise,
          invoiceNo: vch.voucherNumber
        })
      : undefined);

  const url = generateEmailInvoiceUrl({
    email: party?.email || '',
    customerName: vch.partyName || party?.name || 'Customer',
    invoiceNo: vch.voucherNumber,
    invoiceDate: formatDateToDisplay(vch.date),
    totalAmountPaise: vch.totalAmountPaise,
    companyName: activeCompany?.name || 'LekhaPro',
    upiUri: resolvedUpi || undefined
  });
  openExternalShareUrl(url);
}
