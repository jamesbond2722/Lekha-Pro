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
  upiUri?: string;
}

export interface EmailShareOptions {
  email?: string;
  customerName: string;
  invoiceNo: string;
  invoiceDate: string;
  totalAmountPaise: number;
  companyName: string;
  upiUri?: string;
}

/** Formats integer paise to exact UPI decimal amount string ("1250.50") without floating-point math. */
function formatPaiseDecimalForUpi(amountPaise: number): string {
  const abs = Math.max(0, Math.round(Math.abs(amountPaise || 0)));
  const rupees = Math.floor(abs / 100);
  const paise = abs % 100;
  return `${rupees}.${String(paise).padStart(2, '0')}`;
}

/** Builds a NPCI-compliant UPI deep link / QR payload with exact rupee.paise amount and invoice ref. */
export function buildDynamicUpiUri(params: {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  invoiceNo: string;
}): string | null {
  const cleanUpi = (params.upiId || '').trim();
  if (!cleanUpi || !cleanUpi.includes('@') || (params.amountPaise || 0) <= 0) return null;
  const pn = (params.payeeName || 'LekhaPro').trim();
  const am = formatPaiseDecimalForUpi(params.amountPaise);
  const rawNote = (params.invoiceNo || 'PAYMENT').trim();
  const tn = rawNote.toUpperCase().startsWith('INV-') ? rawNote : `INV-${rawNote}`;
  return `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(pn)}&am=${am}&cu=INR&tn=${encodeURIComponent(tn)}`;
}

export function normalizeIndianPhoneForWhatsApp(phone?: string): string {
  const clean = (phone || '').replace(/[^0-9]/g, '');
  if (clean.length === 10) return `91${clean}`;
  return clean;
}

export function generateWhatsAppInvoiceUrl(options: WhatsAppShareOptions): string {
  const cleanPhone = normalizeIndianPhoneForWhatsApp(options.phone);
  const formattedAmount = formatPaise(options.totalAmountPaise);
  let text = `Namaste ${options.customerName},\n\nThank you for choosing *${options.companyName}*.\n\nYour invoice *${options.invoiceNo}* dated *${options.invoiceDate}* for *${formattedAmount}* is ready.`;

  if (options.upiUri) {
    text += `\n\nPay via UPI: ${options.upiUri}`;
  }
  if (options.pdfUrl) {
    text += `\n\nView Invoice: ${options.pdfUrl}`;
  }
  text += `\n\nFor any queries, please reach out to us.`;

  const encoded = encodeURIComponent(text);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function generateEmailInvoiceUrl(options: EmailShareOptions): string {
  const formattedAmount = formatPaise(options.totalAmountPaise);
  const to = (options.email || '').trim();
  const subject = `Invoice ${options.invoiceNo} from ${options.companyName} (${formattedAmount})`;
  let body = `Dear ${options.customerName},\n\nPlease find the summary of invoice ${options.invoiceNo} dated ${options.invoiceDate} for ${formattedAmount} from ${options.companyName}.`;
  if (options.upiUri) {
    body += `\n\nUPI Payment Link: ${options.upiUri}`;
  }
  body += `\n\nThank you for your business.\n${options.companyName}`;
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function openExternalShareUrl(url: string): void {
  const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
  if (api?.openExternal) {
    void api.openExternal(url);
    return;
  }
  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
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
