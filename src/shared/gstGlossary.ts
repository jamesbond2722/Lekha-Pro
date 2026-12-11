/**
 * gstGlossary.ts
 * Plain-language labels and one-line meanings for GST / ITC terms shown on the
 * GST screens. Pure data + one pure function - no React, no database.
 * The legal rule number is kept separately so screens can show it small and muted.
 */

export interface PlainRuleLabel {
  /** Words a shopkeeper understands. */
  plain: string;
  /** Legal reference, shown in small muted text for accountants. */
  legal: string;
}

export const ITC_RULE_LABELS = {
  rule42: {
    plain: 'Common input tax: split between taxable and exempt sales',
    legal: 'Rule 42',
  },
  rule43: {
    plain: 'Machinery / equipment tax credit (spread over 5 years)',
    legal: 'Rule 43',
  },
  rule37: {
    plain: 'Unpaid supplier bills (180 days) / supplier did not file',
    legal: 'Rule 37 / 37A',
  },
} as const satisfies Record<string, PlainRuleLabel>;

const TERMS: ReadonlyArray<{ pattern: RegExp; meaning: string }> = [
  { pattern: /\bIMS\b/, meaning: 'IMS: the GST portal page where you accept, reject or hold your suppliers\' invoices and credit notes.' },
  { pattern: /\bDRC-01B\b/, meaning: 'DRC-01B: a notice on the GST portal when the sales tax in your returns does not match.' },
  { pattern: /\bDRC-01C\b/, meaning: 'DRC-01C: a notice on the GST portal when you claimed more input tax credit than your suppliers reported.' },
  { pattern: /\bGSTR-2B\b/, meaning: 'GSTR-2B: a monthly statement on the GST portal listing the purchases your suppliers reported.' },
  { pattern: /\bGSTR-3B\b/, meaning: 'GSTR-3B: the monthly summary return in which you pay your GST.' },
  { pattern: /\bITC\b/, meaning: 'ITC (input tax credit): GST you paid on purchases that you can deduct from the GST you collect on sales.' },
  { pattern: /\bRCM\b/, meaning: 'RCM (reverse charge): you pay the GST yourself instead of the supplier.' },
  { pattern: /\bLUT\b/, meaning: 'LUT (letter of undertaking): lets you export without paying IGST first.' },
  { pattern: /\bIRN\b/, meaning: 'IRN: the invoice reference number given by the e-invoice portal.' },
];

/**
 * One-line meanings for the GST codes found in `text`, one per line, for use in
 * a title tooltip. Returns undefined when the text has no known code.
 */
export function explainGstTerms(text: string): string | undefined {
  const found = TERMS.filter((t) => t.pattern.test(text ?? '')).map((t) => t.meaning);
  return found.length > 0 ? found.join('\n') : undefined;
}
