/**
 * LekhaPro: Scan Bill Quality Guards (Fixes S1 Defects)
 * 1. Supplier selection: prefers explicit "Party's Name" / "Supplier" / "Sold By" label
 *    over top-of-page document mastheads ("TAX INVOICE", "INVOICE", "BILL OF SUPPLY").
 * 2. Line-item filter: excludes e-mail addresses, phone numbers, PIN/address lines,
 *    and blank-amount metadata rows from being parsed as stock/expense lines.
 * 3. Zero-row tax suppression: forces CGST/SGST/IGST/Cess to 0 paise when taxable == 0
 *    and grand total == 0.
 * 4. Humanized field labels: never exposes internal identifiers like "Line 1 qtyMilli".
 * 5. Financial-year date check: warns in plain English when invoice date falls outside FY.
 * Rule: Strictly < 300 lines. All money in integer paise.
 */

export interface RawScannedPartyCandidate {
  label?: string;
  text: string;
  isMasthead?: boolean;
}

export interface RawScannedLineCandidate {
  lineNo: number;
  description: string;
  qtyMilli: number;
  ratePaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

const GENERIC_MASTHEAD_WORDS = new Set([
  'tax invoice',
  'invoice',
  'bill of supply',
  'cash memo',
  'retail invoice',
  'proforma invoice',
  'delivery challan',
  'credit note',
  'debit note',
  'original for recipient'
]);

const EXPLICIT_SUPPLIER_LABELS = [
  "party's name",
  'party name',
  'supplier name',
  'supplier',
  'sold by',
  'seller',
  'vendor name',
  'from'
];

const INTERNAL_FIELD_LABELS: Record<string, string> = {
  qtyMilli: 'Quantity',
  ratePaise: 'Unit Rate',
  taxablePaise: 'Taxable Value',
  cgstPaise: 'CGST Amount',
  sgstPaise: 'SGST Amount',
  igstPaise: 'IGST Amount',
  totalPaise: 'Line Total',
  gstRateBp: 'GST Rate (%)',
  supplierGstin: 'Supplier GSTIN',
  invoiceNumber: 'Invoice Number',
  invoiceDate: 'Invoice Date'
};

export function humanizeScanFieldLabel(rawFieldKey: string): string {
  // Handle patterns like "Line 1 qtyMilli" or "lines[0].taxablePaise"
  const lineMatch = rawFieldKey.match(/^Line\s+(\d+)\s+([a-zA-Z0-9_]+)$/i);
  if (lineMatch) {
    const lineNum = lineMatch[1];
    const prop = lineMatch[2];
    const cleanProp = INTERNAL_FIELD_LABELS[prop] || prop;
    return `Item ${lineNum} — ${cleanProp}`;
  }
  return INTERNAL_FIELD_LABELS[rawFieldKey] || rawFieldKey;
}

export function selectBestSupplierName(candidates: RawScannedPartyCandidate[]): string {
  const cleaned = candidates
    .map((c) => ({
      label: (c.label || '').trim().toLowerCase().replace(/[:\-]+$/, '').trim(),
      text: (c.text || '').trim(),
      isMasthead: Boolean(c.isMasthead)
    }))
    .filter((c) => c.text.length > 0 && !GENERIC_MASTHEAD_WORDS.has(c.text.toLowerCase()));

  // Priority 1: Explicit "Party's Name" / "Supplier" / "Sold By" label
  for (const labelKey of EXPLICIT_SUPPLIER_LABELS) {
    const match = cleaned.find((c) => c.label === labelKey || c.label.includes(labelKey));
    if (match) return match.text;
  }

  // Priority 2: Non-masthead party candidate
  const nonMasthead = cleaned.find((c) => !c.isMasthead);
  if (nonMasthead) return nonMasthead.text;

  return cleaned[0]?.text || '';
}

export function isAddressOrContactNoiseLine(description: string): boolean {
  const s = (description || '').trim();
  if (!s) return true;
  const lower = s.toLowerCase();

  // E-mail address
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return true;
  // Website URL
  if (/^(https?:\/\/|www\.)/i.test(s)) return true;
  // Phone / Mobile / Fax / GSTIN / PAN metadata lines
  if (/^(ph|phone|mob|mobile|tel|fax|email|e-mail|gstin|pan|state|state code)\s*[:\-]/i.test(lower)) return true;
  // Address / PIN code lines with no item text
  if (/(road|street|nagar|layout|cross|main|floor|building|industrial area|dist|taluk|pin\s*[:\-]?\s*\d{6})/i.test(lower) && /\d{6}/.test(s)) {
    return true;
  }
  return false;
}

export function sanitizeScannedBillLines(rawLines: RawScannedLineCandidate[]): RawScannedLineCandidate[] {
  const kept: RawScannedLineCandidate[] = [];
  for (const line of rawLines) {
    const isZeroMoney =
      line.taxablePaise === 0 &&
      line.totalPaise === 0 &&
      line.ratePaise === 0;

    if (isZeroMoney && isAddressOrContactNoiseLine(line.description)) {
      continue;
    }

    // Suppress ghost tax when taxable and total are both zero
    if (line.taxablePaise === 0 && line.totalPaise === 0) {
      kept.push({
        ...line,
        lineNo: kept.length + 1,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0
      });
    } else {
      kept.push({
        ...line,
        lineNo: kept.length + 1
      });
    }
  }
  return kept;
}

export function checkScanInvoiceDateInFy(
  invoiceDateIso: string,
  fyStartIso: string,
  fyEndIso: string
): { inRange: boolean; warningMessage?: string } {
  if (!invoiceDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDateIso)) {
    return { inRange: false, warningMessage: 'Invoice date could not be read. Please enter the bill date.' };
  }
  if (invoiceDateIso < fyStartIso || invoiceDateIso > fyEndIso) {
    return {
      inRange: false,
      warningMessage: `Invoice date (${invoiceDateIso}) is outside the active financial year (${fyStartIso} to ${fyEndIso}). Confirm if you want to record it in this period.`
    };
  }
  return { inRange: true };
}

export function canConfirmScannedField(fieldValue: string | number | null | undefined): boolean {
  if (fieldValue === null || fieldValue === undefined) return false;
  if (typeof fieldValue === 'string') return fieldValue.trim().length > 0;
  return Number.isFinite(fieldValue);
}
