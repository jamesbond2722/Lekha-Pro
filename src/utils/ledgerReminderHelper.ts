import type { Company, Ledger } from '../types';
import { formatDateToDisplay, formatPaise } from './formatters';
import { normalizeIndianPhoneForWhatsApp, openExternalShareUrl } from './voucherShareHelper';

export function buildPaymentReminderText(params: {
  company?: Company | null;
  partyName: string;
  amountDuePaise: number;
  asOnDate: string;
}): string {
  const companyName = params.company?.name || 'Our Business';
  const amount = formatPaise(Math.abs(params.amountDuePaise));
  const dateLabel = formatDateToDisplay(params.asOnDate);
  const bankLine =
    params.company?.bankAccountNumber || params.company?.bankName
      ? `\nBank: ${params.company.bankName || ''} A/C: ${params.company.bankAccountNumber || ''} IFSC: ${params.company.bankIfsc || ''}`.trim()
      : '';
  return (
    `Dear ${params.partyName},\n` +
    `This is a polite payment reminder from ${companyName}.\n` +
    `Total balance receivable as on ${dateLabel}: ${amount}.` +
    (bankLine ? `\n${bankLine}` : '') +
    `\nKindly arrange payment at your earliest convenience. Thank you.`
  );
}

export function openPaymentReminderWhatsApp(text: string, phone?: string): void {
  const encoded = encodeURIComponent(text);
  const cleanPhone = normalizeIndianPhoneForWhatsApp(phone);
  const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  openExternalShareUrl(url);
}

export function openPaymentReminderEmail(params: {
  email?: string;
  partyName: string;
  companyName?: string;
  text: string;
}): void {
  const subject = `Payment Reminder from ${params.companyName || 'Our Business'} (${params.partyName})`;
  const url = `mailto:${encodeURIComponent((params.email || '').trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(params.text)}`;
  openExternalShareUrl(url);
}

export function findPartyContact(ledgers: Ledger[], partyId?: string, partyName?: string): { phone?: string; email?: string } {
  const found =
    (partyId ? ledgers.find((l) => l.id === partyId) : undefined) ||
    (partyName ? ledgers.find((l) => l.name === partyName) : undefined);
  return { phone: found?.phone, email: found?.email };
}
