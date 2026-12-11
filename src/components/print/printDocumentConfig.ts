import { Company, Voucher, VoucherType } from '../../types';
import { formatDateToDisplay, formatPaise } from '../../utils/formatters';

export type PrintLayoutKind = 'taxInvoice' | 'purchase' | 'creditDebitNote' | 'accounting';

export interface VoucherPrintMeta {
  kind: PrintLayoutKind;
  badge: string;
  heading: string;
  subHeading: string;
  numberLabel: string;
  dateLabel: string;
  partyLabel: string;
  refLabel: string;
  supportsThermal: boolean;
  a4ButtonTitle: string;
}

export function getVoucherPrintMeta(vch: Pick<Voucher, 'voucherType' | 'cgstTotalPaise' | 'sgstTotalPaise' | 'igstTotalPaise'>): VoucherPrintMeta {
  const type = vch.voucherType as VoucherType;
  const hasTax = (vch.cgstTotalPaise || 0) + (vch.sgstTotalPaise || 0) + (vch.igstTotalPaise || 0) > 0;

  switch (type) {
    case 'Sales':
      return {
        kind: 'taxInvoice',
        badge: hasTax ? 'TAX INVOICE' : 'INVOICE',
        heading: hasTax ? 'TAX INVOICE' : 'SALES INVOICE',
        subHeading: 'Original for Recipient',
        numberLabel: 'Invoice No:',
        dateLabel: 'Invoice Date:',
        partyLabel: 'Buyer / Billed To:',
        refLabel: 'Ref / PO No:',
        supportsThermal: true,
        a4ButtonTitle: 'Print Tax Invoice (A4)'
      };
    case 'Purchase':
      return {
        kind: 'purchase',
        badge: 'PURCHASE VOUCHER',
        heading: 'PURCHASE VOUCHER',
        subHeading: 'Inward Supply Record',
        numberLabel: 'Voucher No:',
        dateLabel: 'Bill Date:',
        partyLabel: 'Supplier / Vendor:',
        refLabel: 'Supplier Inv No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Purchase Voucher'
      };
    case 'Credit Note':
      return {
        kind: 'creditDebitNote',
        badge: 'CREDIT NOTE',
        heading: 'CREDIT NOTE',
        subHeading: 'Sales Return / Adjustment',
        numberLabel: 'Credit Note No:',
        dateLabel: 'Note Date:',
        partyLabel: 'Customer / Credited To:',
        refLabel: 'Orig. Invoice No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Credit Note'
      };
    case 'Debit Note':
      return {
        kind: 'creditDebitNote',
        badge: 'DEBIT NOTE',
        heading: 'DEBIT NOTE',
        subHeading: 'Purchase Return / Adjustment',
        numberLabel: 'Debit Note No:',
        dateLabel: 'Note Date:',
        partyLabel: 'Supplier / Debited To:',
        refLabel: 'Orig. Bill No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Debit Note'
      };
    case 'Contra':
      return {
        kind: 'accounting',
        badge: 'CONTRA VOUCHER',
        heading: 'CONTRA VOUCHER',
        subHeading: 'Cash / Bank Fund Transfer',
        numberLabel: 'Voucher No:',
        dateLabel: 'Date:',
        partyLabel: 'Account Summary:',
        refLabel: 'Cheque / UTR Ref:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Contra Voucher'
      };
    case 'Payment':
      return {
        kind: 'accounting',
        badge: 'PAYMENT VOUCHER',
        heading: 'PAYMENT VOUCHER',
        subHeading: 'Payment Advice',
        numberLabel: 'Voucher No:',
        dateLabel: 'Payment Date:',
        partyLabel: 'Paid To / Account:',
        refLabel: 'Ref / Cheque No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Payment Voucher'
      };
    case 'Receipt':
      return {
        kind: 'accounting',
        badge: 'RECEIPT VOUCHER',
        heading: 'RECEIPT VOUCHER',
        subHeading: 'Receipt Acknowledgment',
        numberLabel: 'Receipt No:',
        dateLabel: 'Receipt Date:',
        partyLabel: 'Received From:',
        refLabel: 'Mode / Ref No:',
        supportsThermal: true,
        a4ButtonTitle: 'Print Receipt Voucher'
      };
    case 'Quotation':
      return {
        kind: 'taxInvoice',
        badge: 'QUOTATION',
        heading: 'QUOTATION / ESTIMATE',
        subHeading: 'Valid Commercial Offer (Not a Tax Invoice)',
        numberLabel: 'Quotation No:',
        dateLabel: 'Quote Date:',
        partyLabel: 'Quoted To:',
        refLabel: 'Enquiry Ref:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Quotation (A4)'
      };
    case 'Proforma Invoice':
      return {
        kind: 'taxInvoice',
        badge: 'PROFORMA INVOICE',
        heading: 'PROFORMA INVOICE',
        subHeading: 'Advance Request (Not a GST Tax Invoice)',
        numberLabel: 'Proforma No:',
        dateLabel: 'Date:',
        partyLabel: 'Billed To:',
        refLabel: 'PO / Ref No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Proforma Invoice'
      };
    case 'Sales Order':
      return {
        kind: 'taxInvoice',
        badge: 'SALES ORDER',
        heading: 'SALES ORDER',
        subHeading: 'Confirmed Customer Order',
        numberLabel: 'Order No:',
        dateLabel: 'Order Date:',
        partyLabel: 'Customer / Order By:',
        refLabel: 'Customer PO No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Sales Order'
      };
    case 'Purchase Order':
      return {
        kind: 'purchase',
        badge: 'PURCHASE ORDER',
        heading: 'PURCHASE ORDER',
        subHeading: 'Authorized Supply Order',
        numberLabel: 'PO Number:',
        dateLabel: 'PO Date:',
        partyLabel: 'Vendor / Supplier:',
        refLabel: 'Ref / Quote No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Purchase Order'
      };
    case 'Delivery Note':
    case 'Delivery Challan':
      return {
        kind: 'taxInvoice',
        badge: 'DELIVERY CHALLAN',
        heading: 'DELIVERY CHALLAN / NOTE',
        subHeading: 'Goods Dispatched Without Tax Invoice',
        numberLabel: 'Challan No:',
        dateLabel: 'Dispatch Date:',
        partyLabel: 'Consignee / Ship To:',
        refLabel: 'Order / LR No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Delivery Challan'
      };
    case 'Receipt Note':
      return {
        kind: 'purchase',
        badge: 'RECEIPT NOTE (GRN)',
        heading: 'GOODS RECEIPT NOTE',
        subHeading: 'Material Received Acknowledgement',
        numberLabel: 'GRN No:',
        dateLabel: 'Receipt Date:',
        partyLabel: 'Received From Supplier:',
        refLabel: 'Challan / Inv No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Receipt Note'
      };
    case 'Sales Return':
      return {
        kind: 'creditDebitNote',
        badge: 'SALES RETURN',
        heading: 'SALES RETURN / CREDIT NOTE',
        subHeading: 'Goods Returned by Customer',
        numberLabel: 'Return No:',
        dateLabel: 'Return Date:',
        partyLabel: 'Returned By Customer:',
        refLabel: 'Orig. Invoice No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Sales Return'
      };
    case 'Purchase Return':
      return {
        kind: 'creditDebitNote',
        badge: 'PURCHASE RETURN',
        heading: 'PURCHASE RETURN / DEBIT NOTE',
        subHeading: 'Goods Returned to Supplier',
        numberLabel: 'Return No:',
        dateLabel: 'Return Date:',
        partyLabel: 'Returned To Supplier:',
        refLabel: 'Orig. Bill No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Purchase Return'
      };
    case 'Journal':
    default:
      return {
        kind: 'accounting',
        badge: 'JOURNAL VOUCHER',
        heading: 'JOURNAL VOUCHER',
        subHeading: 'Accounting Adjustment Entry',
        numberLabel: 'Voucher No:',
        dateLabel: 'Voucher Date:',
        partyLabel: 'Ledger Summary:',
        refLabel: 'Reference No:',
        supportsThermal: false,
        a4ButtonTitle: 'Print Journal Voucher'
      };
  }
}

export function openWhatsAppInvoiceShare(vch: Voucher, activeCompany?: Company | null): void {
  const partyName = vch.partyName || 'Customer';
  const amountStr = formatPaise(vch.totalAmountPaise);
  const compName = activeCompany?.name || 'LekhaPro';
  const text = encodeURIComponent(
    `Hello ${partyName},\n\n` +
      `Thank you for your business with *${compName}*.\n` +
      `Here are your Tax Invoice details:\n\n` +
      `Invoice No: ${vch.voucherNumber}\n` +
      `Date: ${formatDateToDisplay(vch.date)}\n` +
      `Total Amount: ${amountStr}\n\n` +
      (activeCompany?.bankAccountNumber
        ? `Bank Details:\nBank: ${activeCompany.bankName}\nA/C: ${activeCompany.bankAccountNumber}\nIFSC: ${activeCompany.bankIfsc}\n\n`
        : '') +
      `Have a great day ahead!`
  );
  window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
}
