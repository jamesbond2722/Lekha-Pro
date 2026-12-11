/**
 * src/shared/safeFormulaCatalog.ts
 * ---------------------------------------------------------------------------
 * Phase 3B Safe Custom Column Formula Engine (Section 5 Item 12):
 *   - Strictly declarative, allowlisted formula catalog for "New / Alter Column".
 *   - Never executes arbitrary code strings; computes exclusively via fixed
 *     integer paise, integer `qty_milli`, or integer basis-point arithmetic
 *     (`10000` = `100.00%`).
 * ---------------------------------------------------------------------------
 */

export type SafeFormulaId =
  | 'diff_a_minus_b'
  | 'sum_a_plus_b'
  | 'gross_margin_paise'
  | 'margin_pct_bp'
  | 'variance_pct_bp'
  | 'effective_rate_paise';

export interface SafeFormulaDefinition {
  id: SafeFormulaId;
  label: string;
  description: string;
  requiresRightColumn: boolean;
  outputType: 'money' | 'qty' | 'percent_bp';
}

export const SAFE_FORMULA_CATALOG: ReadonlyArray<SafeFormulaDefinition> = [
  {
    id: 'diff_a_minus_b',
    label: 'Difference (Column A − Column B)',
    description: 'Subtracts Column B from Column A (e.g., Sales minus Purchases)',
    requiresRightColumn: true,
    outputType: 'money',
  },
  {
    id: 'sum_a_plus_b',
    label: 'Total (Column A + Column B)',
    description: 'Adds Column A and Column B together',
    requiresRightColumn: true,
    outputType: 'money',
  },
  {
    id: 'gross_margin_paise',
    label: 'Gross Margin (Outward Value − Inward Value)',
    description: 'Profit earned on item movement in integer paise',
    requiresRightColumn: true,
    outputType: 'money',
  },
  {
    id: 'margin_pct_bp',
    label: 'Margin % ((Outward − Inward) ÷ Outward)',
    description: 'Percentage margin expressed in basis points (10000 = 100.00%)',
    requiresRightColumn: true,
    outputType: 'percent_bp',
  },
  {
    id: 'variance_pct_bp',
    label: 'Change % ((Current − Previous) ÷ Previous)',
    description: 'Period-over-period percentage growth or drop in basis points',
    requiresRightColumn: true,
    outputType: 'percent_bp',
  },
  {
    id: 'effective_rate_paise',
    label: 'Effective Unit Rate (Value Paise ÷ Qty Milli)',
    description: 'Weighted-average unit rate in integer paise per whole unit',
    requiresRightColumn: true,
    outputType: 'money',
  },
];

export function evaluateSafeFormula(params: {
  formulaId: SafeFormulaId;
  leftVal: number;
  rightVal?: number;
}): number {
  const a = Math.round(Number(params.leftVal || 0));
  const b = Math.round(Number(params.rightVal || 0));

  switch (params.formulaId) {
    case 'diff_a_minus_b':
    case 'gross_margin_paise':
      return a - b;
    case 'sum_a_plus_b':
      return a + b;
    case 'margin_pct_bp':
      if (a === 0) return 0;
      return Math.round(((a - b) * 10000) / Math.abs(a));
    case 'variance_pct_bp':
      if (b === 0) return 0;
      return Math.round(((a - b) * 10000) / Math.abs(b));
    case 'effective_rate_paise':
      if (b <= 0) return 0;
      return Math.round((Math.abs(a) * 1000) / b);
    default:
      return 0;
  }
}

export function formatBasisPoints(bp: number): string {
  const sign = bp < 0 ? '-' : '';
  const abs = Math.abs(Math.round(bp));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}%`;
}
