export interface EngineVoteResult<T> {
  value: T | null;
  agreed: boolean;
  needsCheck: boolean;
  reason?: string;
}

/**
 * Compares readings from two independent offline OCR engines (e.g. Windows OCR vs Tesseract).
 * When both engines read a numeric value and disagree, marks `needsCheck: true` instead of guessing silently.
 */
export function voteNumericReading(
  primaryVal: number | null,
  secondaryVal: number | null,
  fieldLabel: string
): EngineVoteResult<number> {
  if (primaryVal === null && secondaryVal === null) {
    return { value: null, agreed: false, needsCheck: true, reason: `Neither OCR engine could read ${fieldLabel}.` };
  }
  if (primaryVal !== null && secondaryVal === null) {
    return { value: primaryVal, agreed: true, needsCheck: false };
  }
  if (primaryVal === null && secondaryVal !== null) {
    return { value: secondaryVal, agreed: true, needsCheck: false };
  }
  if (primaryVal === secondaryVal) {
    return { value: primaryVal, agreed: true, needsCheck: false };
  }
  return {
    value: primaryVal,
    agreed: false,
    needsCheck: true,
    reason: `OCR engines disagreed on ${fieldLabel} (${primaryVal} vs ${secondaryVal}). Please verify.`,
  };
}
