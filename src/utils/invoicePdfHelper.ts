import type { Voucher } from '../types';

export interface SavePdfResult {
  statusMessage: string | null;
  filePath?: string;
}

export function buildSmartInvoicePdfFilename(vch: Voucher): string {
  const prefix = vch.voucherType === 'Sales' ? 'INV' : vch.voucherType.replace(/\s+/g, '_').toUpperCase();
  const safeVoucher = (vch.voucherNumber || vch.date || 'Document').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeParty = (vch.partyName || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return safeParty ? `${prefix}_${safeVoucher}_${safeParty}.pdf` : `${prefix}_${safeVoucher}_${vch.date}.pdf`;
}

/**
 * Saves an open A4 invoice/voucher preview as an offline PDF using Electron's
 * native printToPDF handler, or falls back to the system print dialog in browsers.
 */
export async function saveVoucherAsPdf(
  vch: Voucher,
  pageSize: 'A4' | 'A5' = 'A4'
): Promise<SavePdfResult> {
  const api = (window as any).electronAPI;
  if (!api?.savePdf) {
    window.print();
    return { statusMessage: null };
  }
  const embeddedFonts = typeof document !== 'undefined'
    ? Array.from(document.styleSheets)
        .filter((s) => !s.href || s.href.startsWith(window.location.origin))
        .map((s) => {
          try {
            return Array.from(s.cssRules).map((r) => r.cssText).join('\n');
          } catch {
            return '';
          }
        })
        .filter(Boolean)
        .join('\n')
    : '';

  const res = await api.savePdf({
    suggestedFileName: buildSmartInvoicePdfFilename(vch),
    pageSize,
    landscape: false,
    embedFonts: true,
    fontCss: embeddedFonts
  });
  if (res?.success) return { statusMessage: 'PDF saved successfully', filePath: res.filePath };
  if (res?.canceled) return { statusMessage: null };
  return { statusMessage: res?.error || 'Could not save PDF' };
}
