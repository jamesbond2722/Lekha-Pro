export type TaxMode = 'intra' | 'inter' | 'unknown';

export function decideTaxMode(
  supplierStateCode: string | null | undefined,
  posStateCode: string | null | undefined,
  buyerStateCode?: string | null,
  _opts?: { supplierStateName?: string | null; buyerStateName?: string | null },
): TaxMode {
  const s = (supplierStateCode || '').trim();
  const p = (posStateCode || buyerStateCode || '').trim();
  if (!s || !p) return 'unknown';
  return s === p ? 'intra' : 'inter';
}
