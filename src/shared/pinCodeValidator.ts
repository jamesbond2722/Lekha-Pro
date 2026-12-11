/**
 * LekhaPro: Phase 4A-2 — Indian PIN Code, State/GSTIN Match & e-Invoice Master Audit
 * Rules per Form GST INV-01 v1.1 (docs/EINVOICE_RULES.md):
 *  - PIN must be strictly 6 digits (100000–999999), or 999999 for Exports (stateCode '96').
 *  - State code (2 digits) must match the first 2 digits of GSTIN when GSTIN is present.
 *  - Never guesses or auto-fills missing values.
 * Rule: Strictly <= 300 lines.
 */

import { validateIndianGstin } from './gstinValidator';

export interface PinValidationResult {
  valid: boolean;
  normalizedPin: string;
  error?: string;
}

const STATE_PIN_PREFIXES: Record<string, string[]> = {
  '01': ['18', '19'],
  '02': ['17'],
  '03': ['14', '15', '16'],
  '04': ['16'],
  '05': ['24', '25', '26'],
  '06': ['12', '13'],
  '07': ['11'],
  '08': ['30', '31', '32', '33', '34'],
  '09': ['20', '21', '22', '23', '24', '25', '26', '27', '28'],
  '10': ['80', '81', '82', '83', '84', '85'],
  '11': ['73'],
  '12': ['79'],
  '13': ['79'],
  '14': ['79'],
  '15': ['79'],
  '16': ['79'],
  '17': ['79'],
  '18': ['78'],
  '19': ['70', '71', '72', '73', '74'],
  '20': ['81', '82', '83'],
  '21': ['75', '76', '77'],
  '22': ['49'],
  '23': ['45', '46', '47', '48'],
  '24': ['36', '37', '38', '39'],
  '26': ['39'],
  '27': ['40', '41', '42', '43', '44'],
  '29': ['56', '57', '58', '59'],
  '30': ['40'],
  '31': ['68'],
  '32': ['67', '68', '69'],
  '33': ['60', '61', '62', '63', '64'],
  '34': ['60', '53', '67'],
  '35': ['74'],
  '36': ['50'],
  '37': ['51', '52', '53'],
  '38': ['19']
};

export function validateIndianPinCode(rawPin: string, stateCode?: string): PinValidationResult {
  const clean = (rawPin || '').trim();
  const st = (stateCode || '').trim().padStart(2, '0');

  if (!clean) {
    return { valid: false, normalizedPin: '', error: 'PIN code is required (6 digits).' };
  }
  if (!/^[0-9]{6}$/.test(clean)) {
    return { valid: false, normalizedPin: clean, error: 'PIN code must be strictly 6 numeric digits.' };
  }

  if (st === '96') {
    if (clean !== '999999') {
      return { valid: false, normalizedPin: clean, error: 'Export / Foreign address (State 96) must use PIN 999999.' };
    }
    return { valid: true, normalizedPin: clean };
  }

  const num = Number(clean);
  if (num < 110001 || num > 999999 || clean === '999999') {
    return { valid: false, normalizedPin: clean, error: 'Enter a valid 6-digit Indian PIN code (110001–999998).' };
  }

  if (st && STATE_PIN_PREFIXES[st]) {
    if (st === '30' && !clean.startsWith('403')) {
      return { valid: false, normalizedPin: clean, error: `PIN ${clean} does not belong to Goa (State 30, expected 403xxx).` };
    }
    if (st === '27' && clean.startsWith('403')) {
      return { valid: false, normalizedPin: clean, error: `PIN ${clean} belongs to Goa (403xxx), not Maharashtra (State 27).` };
    }
    const allowed = STATE_PIN_PREFIXES[st];
    if (!allowed.includes(clean.slice(0, 2))) {
      return {
        valid: false,
        normalizedPin: clean,
        error: `PIN ${clean} does not match State Code ${st} (expected prefix ${allowed.join('/')}).`
      };
    }
  }

  return { valid: true, normalizedPin: clean };
}

export function validateGstinAndStateMatch(rawGstin: string, stateCode?: string): { valid: boolean; error?: string } {
  const clean = (rawGstin || '').trim().toUpperCase();
  if (!clean || clean === 'URP') return { valid: true };
  const gRes = validateIndianGstin(clean);
  if (!gRes.valid) {
    return { valid: false, error: gRes.error || 'Invalid 15-digit GSTIN.' };
  }
  const st = (stateCode || '').trim().padStart(2, '0');
  if (st && st !== '00' && gRes.stateCode !== st) {
    return {
      valid: false,
      error: `GSTIN prefix (${gRes.stateCode}) does not match selected State Code (${st}).`
    };
  }
  return { valid: true };
}

export interface MissingMasterRecord {
  entityKind: 'company' | 'party';
  id: string;
  name: string;
  groupName: string;
  gstin: string;
  missingFields: string[];
}

export function findMissingEinvoiceDetails(input: {
  company?: {
    id: string;
    name: string;
    gstin?: string;
    address?: string;
    city?: string;
    pinCode?: string;
    stateCode?: string;
  } | null;
  ledgers: Array<{
    id: string;
    name: string;
    groupName?: string;
    gstin?: string;
    address?: string;
    city?: string;
    pinCode?: string;
    stateCode?: string;
  }>;
}): MissingMasterRecord[] {
  const out: MissingMasterRecord[] = [];

  if (input.company) {
    const c = input.company;
    const missing: string[] = [];
    if (!(c.gstin || '').trim()) missing.push('Company GSTIN');
    if ((c.address || '').trim().length < 3) missing.push('Address (min 3 chars)');
    if ((c.city || '').trim().length < 3) missing.push('City / Location');
    const pinCheck = validateIndianPinCode(c.pinCode || '', c.stateCode);
    if (!pinCheck.valid) missing.push('6-digit PIN Code');
    const stCheck = validateGstinAndStateMatch(c.gstin || '', c.stateCode);
    if (!stCheck.valid) missing.push('State / GSTIN Mismatch');

    if (missing.length > 0) {
      out.push({
        entityKind: 'company',
        id: c.id,
        name: c.name || 'Active Company',
        groupName: 'Company Profile (SellerDtls)',
        gstin: c.gstin || '',
        missingFields: missing
      });
    }
  }

  for (const l of input.ledgers) {
    const grp = (l.groupName || '').trim();
    const isParty = /debtor|creditor|party|customer|supplier|vendor/i.test(grp) || Boolean((l.gstin || '').trim());
    if (!isParty) continue;

    const missing: string[] = [];
    const st = (l.stateCode || '').trim().padStart(2, '0');
    const hasGstin = Boolean((l.gstin || '').trim());
    if (st !== '96' && !hasGstin) missing.push('Party GSTIN');
    if (hasGstin && !validateGstinAndStateMatch(l.gstin || '', st).valid) {
      missing.push('Valid GSTIN / State Match');
    }
    if ((l.address || '').trim().length < 3) missing.push('Address (min 3 chars)');
    if ((l.city || '').trim().length < 3) missing.push('City / Location');
    if (!validateIndianPinCode(l.pinCode || '', st).valid) missing.push('6-digit PIN Code');

    if (missing.length > 0) {
      out.push({
        entityKind: 'party',
        id: l.id,
        name: l.name,
        groupName: grp || 'Party Ledger',
        gstin: l.gstin || '',
        missingFields: missing
      });
    }
  }

  return out;
}
