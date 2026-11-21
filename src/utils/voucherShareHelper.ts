/**
 * LekhaPro: WhatsApp & SMS Share Helper
 * Generates direct WhatsApp share links and SMS notification texts
 * Rule: Strictly < 300 lines.
 */

import { formatPaise } from './formatters';

export interface WhatsAppShareOptions {
  phone: string;
  customerName: string;
  invoiceNo: string;
  invoiceDate: string;
  totalAmountPaise: number;
  companyName: string;
  pdfUrl?: string;
}

export function generateWhatsAppInvoiceUrl(options: WhatsAppShareOptions): string {
  // Clean phone number (remove spaces, hyphens, ensure country code)
  let cleanPhone = options.phone.replace(/[^0-9]/g, '');
  if (cleanPhone.length === 10) {
    cleanPhone = `91${cleanPhone}`;
  }

  const formattedAmount = formatPaise(options.totalAmountPaise);
  let text = `Namaste ${options.customerName},\n\nThank you for choosing *${options.companyName}*.\n\nYour invoice *${options.invoiceNo}* dated *${options.invoiceDate}* for *${formattedAmount}* is ready.`;

  if (options.pdfUrl) {
    text += `\n\n📄 View Invoice: ${options.pdfUrl}`;
  }

  text += `\n\nFor any queries, please reach out to us.`;

  const encoded = encodeURIComponent(text);
  return `https://wa.me/${cleanPhone}?text=${encoded}`;
}

export interface SmsShareOptions {
  customerName: string;
  invoiceNo: string;
  totalAmountPaise: number;
  companyName: string;
}

export function generateSmsInvoiceText(options: SmsShareOptions): string {
  const formattedAmount = formatPaise(options.totalAmountPaise);
  return `Dear ${options.customerName}, your invoice ${options.invoiceNo} for ${formattedAmount} from ${options.companyName} is generated. Thank you for your business.`;
}
