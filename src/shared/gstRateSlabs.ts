import gstRatesTable from '../../electron/data/gstRates.json';

export interface GstRateRegime {
  id: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  slabsBp: number[];
  note: string;
}

const REGIMES: GstRateRegime[] = gstRatesTable.regimes as GstRateRegime[];

/** Returns the statutory GST slab regime active on a given ISO date (YYYY-MM-DD). */
export function getGstRegimeOnDate(isoDate?: string | null): GstRateRegime {
  const d = (isoDate || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    return REGIMES[REGIMES.length - 1];
  }
  const match = REGIMES.find(
    (r) => d >= r.effectiveFrom && (!r.effectiveTo || d <= r.effectiveTo)
  );
  return match || REGIMES[REGIMES.length - 1];
}

/** Returns allowed GST percentages (e.g. [0, 5, 18, 40]) for dropdowns on a given date. */
export function getValidGstSlabsPercentOnDate(isoDate?: string | null): number[] {
  return getGstRegimeOnDate(isoDate).slabsBp.map((bp) => bp / 100);
}

/** Checks whether a GST rate in basis points (e.g. 1800 = 18%) was valid on the invoice date. */
export function isValidGstRateBpOnDate(rateBp: number, isoDate?: string | null): boolean {
  const regime = getGstRegimeOnDate(isoDate);
  return regime.slabsBp.includes(Math.round(rateBp));
}
