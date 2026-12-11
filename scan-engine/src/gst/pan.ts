import { panShapeOk } from '../extract/gstBasics';

export function panFromGstin(gstin: string): string | null {
  const s = (gstin || '').trim().toUpperCase();
  if (s.length !== 15) return null;
  const pan = s.slice(2, 12);
  return panShapeOk(pan) ? pan : null;
}

export function validatePan(pan: string): boolean {
  return panShapeOk((pan || '').trim().toUpperCase());
}
