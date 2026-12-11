/**
 * LekhaPro: Phase 7A-2 — E-Way Bill Transport Validators & IST Date Formatter
 * Validates Indian vehicle numbers, 15-char GSTIN / NIC Transporter IDs,
 * explicit non-default transport distance (km), and IST DD/MM/YYYY formatting.
 * Rule: Strictly <= 300 lines. Zero silent defaults.
 */

import { validateIndianGstin } from './gstinValidator';

export interface TransportFieldValidation {
  valid: boolean;
  normalized: string;
  error?: string;
}

// Standard Indian RTO (e.g. KA01AB1234, DL3CAF0001), Bharat Series (22BH1234AA),
// Defence/Army (01A123456A), and Temporary (TR) formats.
const STANDARD_VEHICLE_RE = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
const BHARAT_SERIES_RE = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
const TEMP_VEHICLE_RE = /^TR[A-Z0-9]{4,13}$/;
const NIC_TRANSIN_RE = /^88[A-Z0-9]{13}$/;

export function validateIndianVehicleNumber(raw: string): TransportFieldValidation {
  const clean = (raw || '').replace(/[\s-]+/g, '').toUpperCase();
  if (!clean) {
    return { valid: false, normalized: '', error: 'Vehicle number is empty.' };
  }
  if (clean.length < 6 || clean.length > 15) {
    return {
      valid: false,
      normalized: clean,
      error: 'Vehicle number must be 6 to 15 alphanumeric characters (e.g. KA01AB1234).'
    };
  }
  if (STANDARD_VEHICLE_RE.test(clean) || BHARAT_SERIES_RE.test(clean) || TEMP_VEHICLE_RE.test(clean)) {
    return { valid: true, normalized: clean };
  }
  return {
    valid: false,
    normalized: clean,
    error: `Invalid Indian vehicle number format "${clean}" (expected e.g. KA01AB1234 or 22BH1234AA).`
  };
}

export function validateTransporterId(raw: string): TransportFieldValidation {
  const clean = (raw || '').trim().toUpperCase();
  if (!clean) {
    return { valid: false, normalized: '', error: 'Transporter ID is empty.' };
  }
  if (clean.length !== 15) {
    return {
      valid: false,
      normalized: clean,
      error: 'Transporter ID must be 15 characters (15-digit GSTIN or NIC 88-series TRANSIN).'
    };
  }
  if (NIC_TRANSIN_RE.test(clean)) {
    return { valid: true, normalized: clean };
  }
  const gstinCheck = validateIndianGstin(clean);
  if (!gstinCheck.valid) {
    return {
      valid: false,
      normalized: clean,
      error: gstinCheck.error || 'Invalid 15-character Transporter ID / GSTIN.'
    };
  }
  return { valid: true, normalized: clean };
}

export function validateEwayDistanceKm(raw: number | string | null | undefined): {
  valid: boolean;
  distanceKm: number | null;
  error?: string;
} {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return {
      valid: false,
      distanceKm: null,
      error: 'Approximate transport distance (km) must be typed explicitly; no default is assumed.'
    };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return {
      valid: false,
      distanceKm: null,
      error: 'Distance (km) must be a whole number.'
    };
  }
  if (num < 1 || num > 4000) {
    return {
      valid: false,
      distanceKm: null,
      error: 'Distance (km) must be between 1 and 4000 km per NIC E-Way Bill limits.'
    };
  }
  return { valid: true, distanceKm: num };
}

/**
 * Formats a YYYY-MM-DD date string or ISO timestamp to DD/MM/YYYY in Indian Standard Time (UTC+05:30).
 * Prevents off-by-one date shifts near UTC midnight.
 */
export function formatEwayDateIst(dateOrIso: string): string {
  const trimmed = (dateOrIso || '').trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    return `${d}/${m}/${y}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return '';
  const istMs = parsed.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(ist.getUTCFullYear());
  return `${dd}/${mm}/${yyyy}`;
}
