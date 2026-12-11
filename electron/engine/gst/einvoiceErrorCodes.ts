/**
 * LekhaPro: Phase 5B — NIC IRP Error Code to Plain-English Fix Mapper
 * Maps official NIC e-Invoice Portal error codes to actionable fixes and target screens.
 * Unknown codes are preserved verbatim as received.
 * Rule: Strictly <= 300 lines.
 */

import type { EinvoiceFixScreen } from './einvoiceTypes';

export interface MappedIrpError {
  code: string;
  portalMessage: string;
  plainFix: string;
  fixScreen: EinvoiceFixScreen;
}

const NIC_ERROR_CATALOG: Record<string, { plainFix: string; fixScreen: EinvoiceFixScreen }> = {
  '2150': {
    plainFix: 'Duplicate IRN: this invoice is already registered on the IRP. Download the existing IRN from portal MIS Reports instead of re-uploading.',
    fixScreen: 'voucher'
  },
  '2172': {
    plainFix: 'Intra-state supply cannot have IGST. Open the voucher and switch tax to CGST + SGST (or check party State Code).',
    fixScreen: 'voucher'
  },
  '2174': {
    plainFix: 'Inter-state supply cannot have CGST/SGST. Open the voucher and switch tax to IGST.',
    fixScreen: 'voucher'
  },
  '2176': {
    plainFix: 'Invalid HSN/SAC code on one or more items. Open Masters and enter a valid 4/6/8-digit HSN/SAC.',
    fixScreen: 'stock_item'
  },
  '2177': {
    plainFix: 'Invalid Unit Quantity Code (UQC). Update the item unit to a standard GST UQC (e.g. NOS, KGS, PCS, BOX).',
    fixScreen: 'stock_item'
  },
  '2182': {
    plainFix: 'Sum of line taxable amounts does not equal invoice taxable value. Open the voucher and recalculate totals.',
    fixScreen: 'voucher'
  },
  '2189': {
    plainFix: 'Grand invoice total does not tie with taxable + tax + round-off. Open the voucher and verify round-off and line totals.',
    fixScreen: 'voucher'
  },
  '2193': {
    plainFix: 'Line assessable value must equal Gross Amount minus Discount. Check item discount on the voucher.',
    fixScreen: 'voucher'
  },
  '2194': {
    plainFix: 'Line total item value does not equal Assessable Value + GST + Cess. Open the voucher and recalculate line taxes.',
    fixScreen: 'voucher'
  },
  '2211': {
    plainFix: 'Supplier GSTIN and Buyer GSTIN cannot be the same. Check the selected customer ledger.',
    fixScreen: 'party_master'
  },
  '2212': {
    plainFix: 'Recipient GSTIN cannot be URP for B2B e-invoices. Enter the buyer 15-digit GSTIN in Party Master.',
    fixScreen: 'party_master'
  },
  '2227': {
    plainFix: 'CGST and SGST amounts must be equal on intra-state lines. Recalculate GST on the voucher.',
    fixScreen: 'voucher'
  },
  '2230': {
    plainFix: 'IRN cannot be cancelled while an E-Way Bill is active. Cancel the E-Way Bill on the portal first, then cancel the IRN.',
    fixScreen: 'voucher'
  },
  '2240': {
    plainFix: 'GST rate slab is invalid for the HSN/SAC code. Update the item GST rate in Masters.',
    fixScreen: 'stock_item'
  },
  '2242': {
    plainFix: 'Recipient PIN code is missing or does not match the buyer State Code. Fix PIN/State in Party Master.',
    fixScreen: 'party_master'
  },
  '2262': {
    plainFix: 'IGST cannot be charged on an intra-state supply. Correct Place of Supply or tax head on the voucher.',
    fixScreen: 'voucher'
  },
  '2265': {
    plainFix: 'Recipient or Ship-To state code is invalid for B2B/SEZ/Deemed Export. Check State Code in Party Master.',
    fixScreen: 'party_master'
  },
  '2272': {
    plainFix: 'PIN code 999999 is allowed only for foreign exports (State 96). Enter a valid 6-digit Indian PIN in Party Master.',
    fixScreen: 'party_master'
  },
  '2278': {
    plainFix: 'An IRN was already generated and cancelled for this invoice number; NIC blocks reusing a cancelled number. Issue a fresh invoice number.',
    fixScreen: 'voucher'
  },
  '2283': {
    plainFix: 'Document date is older than the 30-day IRP reporting window for taxpayers with AATO >= ₹10 Crore.',
    fixScreen: 'voucher'
  },
  '2284': {
    plainFix: 'Document date cannot be earlier than 1 October 2020.',
    fixScreen: 'voucher'
  },
  '2288': {
    plainFix: 'Recipient GSTIN format or checksum is invalid. Correct the 15-digit GSTIN in Party Master.',
    fixScreen: 'party_master'
  },
  '2293': {
    plainFix: 'Invalid document date format (IRP expects DD/MM/YYYY). Check the voucher date.',
    fixScreen: 'voucher'
  },
  '3028': {
    plainFix: 'Recipient GSTIN is not synced in the IRP database. On einvoice1.gst.gov.in, use Search → Tax Payer / GSTIN → Update, then re-upload.',
    fixScreen: 'party_master'
  },
  '3029': {
    plainFix: 'Recipient GSTIN is inactive or cancelled on the GST Portal. Verify customer GST registration status.',
    fixScreen: 'party_master'
  }
};

export function mapNicIrpErrorCode(rawCode?: string | null, rawMessage?: string | null): MappedIrpError {
  const code = String(rawCode || '').trim();
  const portalMessage = String(rawMessage || '').trim();
  const known = code ? NIC_ERROR_CATALOG[code] : undefined;

  if (known) {
    const prefix = `[Code ${code}]`;
    const detail = portalMessage ? ` (${portalMessage})` : '';
    return {
      code,
      portalMessage,
      plainFix: `${prefix} ${known.plainFix}${detail}`,
      fixScreen: known.fixScreen
    };
  }

  const fallbackMsg = portalMessage
    ? `${code ? `[Code ${code}] ` : ''}${portalMessage}`
    : code
      ? `Portal rejected with error code ${code}`
      : 'Portal rejected this invoice without an error description.';

  return {
    code: code || 'PORTAL_REJECTED',
    portalMessage,
    plainFix: fallbackMsg,
    fixScreen: 'voucher'
  };
}
