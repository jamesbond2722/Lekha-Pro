const GSTIN_FORMAT_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const GSTIN_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface GstinValidationResult {
  valid: boolean;
  stateCode: string;
  pan: string;
  error?: string;
}

/** Validates 15-character Indian GSTIN format and Mod-36 checksum offline. */
export function validateIndianGstin(raw: string): GstinValidationResult {
  const gstin = (raw || '').trim().toUpperCase();
  if (!gstin) {
    return { valid: false, stateCode: '', pan: '', error: 'GSTIN is empty.' };
  }
  if (gstin.length !== 15 || !GSTIN_FORMAT_RE.test(gstin)) {
    return {
      valid: false,
      stateCode: gstin.slice(0, 2),
      pan: gstin.slice(2, 12),
      error: 'GSTIN must be 15 characters in standard format (e.g. 29ABCDE1234F1ZW).',
    };
  }

  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const codePoint = GSTIN_CHARSET.indexOf(gstin[i]);
    if (codePoint < 0) {
      return { valid: false, stateCode: gstin.slice(0, 2), pan: gstin.slice(2, 12), error: 'Invalid GSTIN character.' };
    }
    const factor = i % 2 === 0 ? 1 : 2;
    const product = codePoint * factor;
    sum += Math.floor(product / 36) + (product % 36);
  }
  const checkCodePoint = (36 - (sum % 36)) % 36;
  const expectedCheckChar = GSTIN_CHARSET[checkCodePoint];
  if (gstin[14] !== expectedCheckChar) {
    return {
      valid: false,
      stateCode: gstin.slice(0, 2),
      pan: gstin.slice(2, 12),
      error: `Invalid GSTIN checksum (expected "${expectedCheckChar}" as 15th character).`,
    };
  }

  return {
    valid: true,
    stateCode: gstin.slice(0, 2),
    pan: gstin.slice(2, 12),
  };
}
