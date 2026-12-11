/**
 * Phase P14: Pure 1-click Split, Merge, Add, and Remove helpers for Scan Review line items.
 * Lets the accountant fix any merged or wrapped OCR stock line in one click.
 */

import type { ScanInvoice, ScanLine as ScanInvoiceLine } from '../../../scan-engine/src/core/types';

function renumberLines(lines: ScanInvoiceLine[]): ScanInvoiceLine[] {
  return lines.map((ln, idx) => ({ ...ln, lineNo: idx + 1 }));
}

function makeBlankLine(lineNo: number, description: string = ''): ScanInvoiceLine {
  const emptyStr = { value: description, confidence: 1, source: 'user' as const };
  const zeroNum = { value: 0, confidence: 1, source: 'user' as const };
  return {
    lineNo,
    description: emptyStr as any,
    hsn: { value: '', confidence: 1, source: 'user' as const } as any,
    qtyMilli: { value: 1000, confidence: 1, source: 'user' as const } as any,
    unit: { value: 'PCS', confidence: 1, source: 'user' as const } as any,
    ratePaise: zeroNum as any,
    discountPaise: zeroNum as any,
    taxableValuePaise: zeroNum as any,
    gstRateBp: zeroNum as any,
    cgstPaise: zeroNum as any,
    sgstPaise: zeroNum as any,
    igstPaise: zeroNum as any,
    cessPaise: zeroNum as any,
    amountPaise: zeroNum as any
  } as ScanInvoiceLine;
}

/**
 * Splits a merged line item into two separate rows.
 * Splits on newline, semicolon, pipe `|`, or midpoint word boundary.
 */
export function splitInvoiceLine(invoice: ScanInvoice, lineNo: number): ScanInvoice {
  const idx = invoice.lines.findIndex((l) => l.lineNo === lineNo);
  if (idx < 0) return invoice;

  const target = invoice.lines[idx];
  const rawDesc = String(target.description?.value || '').trim();
  let firstDesc = rawDesc;
  let secondDesc = '';

  const delimParts = rawDesc.split(/\r?\n|\s*[;|]\s*/).map((s) => s.trim()).filter(Boolean);
  if (delimParts.length >= 2) {
    firstDesc = delimParts[0];
    secondDesc = delimParts.slice(1).join(' ');
  } else {
    const words = rawDesc.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      const mid = Math.ceil(words.length / 2);
      firstDesc = words.slice(0, mid).join(' ');
      secondDesc = words.slice(mid).join(' ');
    }
  }

  const updatedFirst: ScanInvoiceLine = {
    ...target,
    description: { ...target.description, value: firstDesc }
  };
  const secondRow = makeBlankLine(lineNo + 1, secondDesc);

  const nextLines = [
    ...invoice.lines.slice(0, idx),
    updatedFirst,
    secondRow,
    ...invoice.lines.slice(idx + 1)
  ];
  return { ...invoice, lines: renumberLines(nextLines) };
}

/** Merges a wrapped continuation row into the row directly above it. */
export function mergeInvoiceLineWithAbove(invoice: ScanInvoice, lineNo: number): ScanInvoice {
  const idx = invoice.lines.findIndex((l) => l.lineNo === lineNo);
  if (idx <= 0) return invoice;

  const above = invoice.lines[idx - 1];
  const current = invoice.lines[idx];
  const mergedDesc = [above.description?.value || '', current.description?.value || '']
    .map((s) => String(s).trim())
    .filter(Boolean)
    .join(' ');

  const mergedAbove: ScanInvoiceLine = {
    ...above,
    description: { ...above.description, value: mergedDesc },
    hsn: above.hsn?.value ? above.hsn : current.hsn,
    taxableValuePaise: {
      ...above.taxableValuePaise,
      value: (above.taxableValuePaise?.value || 0) + (current.taxableValuePaise?.value || 0)
    }
  };

  const nextLines = [
    ...invoice.lines.slice(0, idx - 1),
    mergedAbove,
    ...invoice.lines.slice(idx + 1)
  ];
  return { ...invoice, lines: renumberLines(nextLines) };
}

export function addBlankInvoiceLine(invoice: ScanInvoice): ScanInvoice {
  const next = [...invoice.lines, makeBlankLine(invoice.lines.length + 1, '')];
  return { ...invoice, lines: renumberLines(next) };
}

export function removeInvoiceLine(invoice: ScanInvoice, lineNo: number): ScanInvoice {
  if (invoice.lines.length <= 1) return invoice;
  const next = invoice.lines.filter((l) => l.lineNo !== lineNo);
  return { ...invoice, lines: renumberLines(next) };
}
