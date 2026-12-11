// path: voice-engine/src/numberWords/units.ts
// Currency / scaling unit words that may appear around a spoken amount.

export const CURRENCY_UNITS = new Set([
  'rupees', 'rupee', 'rupaye', 'rupai', 'rupayi', 'rs', 'r.s', 'inr',
  'paise', 'paisa', 'païsa',
]);

export const SCALE_UNITS: Record<string, number> = {
  k: 1000, thousand: 1000, hazaar: 1000, hajar: 1000, hajaar: 1000, hazar: 1000,
  lakh: 100000, lac: 100000, lakhs: 100000, lacs: 100000,
  million: 1000000, crore: 10000000, crores: 10000000, karod: 10000000,
  billion: 1000000000,
};
