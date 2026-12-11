// The "Scan engine" choice: Automatic / Tesseract / Windows.
// The setting screen and saving it are not part of this step; the screen calls setScanEngine().

export type ScanEngineChoice = 'auto' | 'tesseract' | 'windows';

export const SCAN_ENGINE_LABELS: Record<ScanEngineChoice, string> = {
  auto: 'Automatic',
  tesseract: 'Tesseract',
  windows: 'Windows',
};

/** Accepts the saved value (any type) and gives a valid choice; anything unknown means Automatic. */
export function normalizeScanEngine(raw: unknown): ScanEngineChoice {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return v === 'tesseract' || v === 'windows' ? v : 'auto';
}

let current: ScanEngineChoice = 'auto';
export function getScanEngine(): ScanEngineChoice { return current; }
export function setScanEngine(raw: unknown): ScanEngineChoice { current = normalizeScanEngine(raw); return current; }
