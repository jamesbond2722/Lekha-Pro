import { gstinCheckChar14, gstinValid, STATE_NAMES } from '../extract/gstBasics';

export function gstinCheckChar(first14: string): string {
  return gstinCheckChar14(first14.toUpperCase());
}

export function validateGstin(raw: string): { valid: boolean; stateCode?: string; reason?: string } {
  const s = (raw || '').trim().toUpperCase();
  if (s.length !== 15) return { valid: false, reason: 'GSTIN must be 15 characters' };
  const stateCode = s.slice(0, 2);
  if (!STATE_NAMES[stateCode]) return { valid: false, reason: `Unknown state code ${stateCode}` };
  if (!gstinValid(s)) return { valid: false, reason: 'Invalid GSTIN format or check digit' };
  return { valid: true, stateCode };
}
