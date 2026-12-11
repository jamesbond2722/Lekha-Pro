/**
 * Single source of truth for fictional demo data, placeholders, and test fixtures.
 * All GSTINs are verified against the Mod-36 checksum in `gstinValidator.ts`.
 * Never hard-code real person names, phone numbers, or GSTINs elsewhere.
 */
export const SAMPLE_IDENTITY = {
  companyName: 'Demo Traders Private Limited',
  ownerNamePlaceholder: 'Demo Owner',
  usernamePlaceholder: 'admin',
  companyGstinKarnataka: '29ABCDE1234F1ZW',
  partyGstinMaharashtra: '27ABCDE1234F1Z0',
  invalidSampleGstin: '29ABCDE1234F1Z5', // Tampered check digit for negative tests only
  pan: 'ABCDE1234F',
  stateCodeKarnataka: '29',
  stateCodeMaharashtra: '27',
  customerA: 'Sample Customer A',
  customerB: 'Sample Customer B',
  supplierA: 'Sample Supplier A',
  phone: '90000 00000',
  email: 'demo@example.com',
  bankIfsc: 'ABCD0123456',
  bankAccount: '000000000000',
  salesInvoiceNo: 'INV-0001',
  purchaseInvoiceNo: 'PUR-0001',
  gstSalesLedgerName: 'GST Sales @18%',
} as const;

export const ALLOWED_SAMPLE_GSTINS = new Set<string>([
  SAMPLE_IDENTITY.companyGstinKarnataka,
  SAMPLE_IDENTITY.partyGstinMaharashtra,
]);
