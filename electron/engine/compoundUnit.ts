export interface CompoundUnitDefinition {
  firstUnitId: string;
  firstUnitSymbol: string;
  conversionFactor: number; // e.g. 12 for 1 Box = 12 Nos
  secondUnitId: string;
  secondUnitSymbol: string;
}

export interface FormattedQuantityResult {
  baseQty: number;
  baseString: string;
  compoundString?: string;
  displayString: string;
}

/**
 * Formats a quantity in base units into both simple and compound representations.
 * Example: 28,000 milli (28 units) with 1 Box = 12 Nos =>
 *   baseString: "28 Nos"
 *   compoundString: "2 Box 4 Nos"
 *   displayString: "28 Nos (2 Box 4 Nos)"
 */
export function formatCompoundQuantity(
  qtyMilli: number,
  baseSymbol: string,
  compoundDef?: {
    firstUnitSymbol: string;
    conversionFactor: number;
    secondUnitSymbol: string;
  } | null
): FormattedQuantityResult {
  const baseQty = qtyMilli / 1000;
  const baseString = `${baseQty} ${baseSymbol}`;

  if (!compoundDef || !compoundDef.conversionFactor || compoundDef.conversionFactor <= 1) {
    return {
      baseQty,
      baseString,
      displayString: baseString
    };
  }

  const factor = compoundDef.conversionFactor;
  const isNegative = baseQty < 0;
  const absQty = Math.abs(baseQty);

  const major = Math.floor(absQty / factor);
  const minor = Math.round((absQty % factor) * 1000) / 1000;

  const parts: string[] = [];
  if (major > 0 || minor === 0) {
    parts.push(`${isNegative ? '-' : ''}${major} ${compoundDef.firstUnitSymbol}`);
  }
  if (minor > 0) {
    parts.push(`${minor} ${compoundDef.secondUnitSymbol}`);
  }

  const compoundString = parts.join(' ');
  const displayString = `${baseString} (${compoundString})`;

  return {
    baseQty,
    baseString,
    compoundString,
    displayString
  };
}

/**
 * Parses user input in compound format (e.g. "2 Box 4 Nos" or "2-4") into total base quantity thousandths (qty_milli).
 */
export function parseCompoundQuantityToMilli(
  input: string,
  conversionFactor: number
): number {
  if (!input || !input.trim()) return 0;
  const clean = input.trim();

  // Pattern 1: "2-4" or "2/4" (Tally style: 2 boxes, 4 pieces)
  const dashMatch = clean.match(/^(-?\d+)[-/](\d+(?:\.\d+)?)$/);
  if (dashMatch) {
    const major = parseInt(dashMatch[1], 10);
    const minor = parseFloat(dashMatch[2]);
    const total = major * conversionFactor + (major < 0 ? -minor : minor);
    return Math.round(total * 1000);
  }

  // Pattern 2: "2 Box 4 Nos" or "2 Box" or "4 Nos"
  const words = clean.split(/\s+/);
  let totalBase = 0;
  let currentNum: number | null = null;

  for (const token of words) {
    const num = parseFloat(token);
    if (!isNaN(num)) {
      currentNum = num;
    } else if (currentNum !== null) {
      // If it looks like the major unit, multiply by factor
      totalBase += currentNum;
      currentNum = null;
    }
  }

  if (currentNum !== null) {
    totalBase += currentNum;
  }

  return Math.round(totalBase * 1000);
}
