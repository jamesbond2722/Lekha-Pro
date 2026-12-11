/**
 * LekhaPro: Phase 7B-1 — NIC E-Way Bill Portal Error Code Mapper
 * Maps common NIC E-Way Bill portal rejection codes to plain-English fixes.
 * Unknown codes are returned as received without guessing.
 * Rule: Strictly <= 300 lines.
 */

const EWAY_ERROR_FIXES: Record<string, string> = {
  '201': 'Invalid supplier or recipient GSTIN. Open Company Profile or Party Master and check the 15-digit GSTIN.',
  '202': 'Invalid document number format. Use only letters, numbers, / or - (max 16 chars).',
  '203': 'Document date cannot be in the future. Fix the voucher date.',
  '209': 'Invalid HSN code on one or more items. Open Stock Item master and enter a valid 4–8 digit HSN.',
  '214': 'Invalid vehicle number format. Enter a standard RTO or BH vehicle number (e.g. KA16AB1234).',
  '215': 'Invalid transport distance. Enter the exact road distance between 1 and 4000 km.',
  '224': 'Invalid 6-digit PIN code or PIN does not match the state code. Fix Company or Party PIN.',
  '238': 'An E-Way Bill already exists for this document number and date on the portal.',
  '302': 'Invalid 12-digit E-Way Bill number. Check the E-Way Bill number before updating Part-B.',
  '312': 'E-Way Bill validity has expired; Part-B vehicle update is no longer allowed on the portal.',
  '401': 'Part-B vehicle update rejected by portal. Verify vehicle number, reason code, and place.'
};

export function mapNicEwayErrorCode(code?: string | null, rawMessage?: string | null): string {
  const cleanCode = String(code || '').trim();
  const cleanRaw = String(rawMessage || '').trim();
  if (cleanCode && EWAY_ERROR_FIXES[cleanCode]) {
    return `[${cleanCode}] ${EWAY_ERROR_FIXES[cleanCode]}${cleanRaw ? ` (Portal: ${cleanRaw})` : ''}`;
  }
  if (cleanCode && cleanRaw) return `[${cleanCode}] ${cleanRaw}`;
  if (cleanRaw) return cleanRaw;
  if (cleanCode) return `Portal error code ${cleanCode} (unknown code — check NIC E-Way Bill portal).`;
  return 'Rejected by E-Way Bill portal (no error message returned).';
}
