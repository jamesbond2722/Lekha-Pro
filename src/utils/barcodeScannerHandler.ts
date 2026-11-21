/**
 * Barcode & Hardware Scanner Integration
 *
 * Catches hardware barcode / QR code scanner input streams (which emulate
 * high-speed keyboard input < 50ms per character followed by Enter).
 * Matches scanned codes against stock items by barcode, SKU, or HSN.
 */

export interface ScannableItem {
  id: string;
  name: string;
  barcode?: string;
  hsnCode?: string;
  ratePaise?: number;
}

export interface BarcodeMatchResult {
  item: ScannableItem;
  matchType: 'barcode' | 'hsn' | 'id';
}

/**
 * Hardware Scanner Event Accumulator
 * Hardware scanners type fast (< 50ms per key) and send Enter.
 */
export class HardwareScannerDetector {
  private buffer: string = '';
  private lastKeyTimestamp: number = 0;
  private maxCharIntervalMs: number = 60; // Max ms between keys for scanner speed
  private onScanCallback: (scannedText: string) => void;

  constructor(onScan: (scannedText: string) => void, maxIntervalMs = 60) {
    this.onScanCallback = onScan;
    this.maxCharIntervalMs = maxIntervalMs;
  }

  public handleKeyPress(key: string, timestamp: number = Date.now()): boolean {
    const elapsed = timestamp - this.lastKeyTimestamp;
    this.lastKeyTimestamp = timestamp;

    if (key === 'Enter') {
      if (this.buffer.length >= 2) {
        const scanned = this.buffer.trim();
        this.buffer = '';
        if (scanned) {
          this.onScanCallback(scanned);
          return true; // Handled as scanner input
        }
      }
      this.buffer = '';
      return false;
    }

    // Single printable character
    if (key.length === 1) {
      if (this.buffer.length > 0 && elapsed > this.maxCharIntervalMs) {
        // Too slow for hardware scanner: reset buffer to current character
        this.buffer = key;
      } else {
        this.buffer += key;
      }
    }

    return false;
  }

  public reset(): void {
    this.buffer = '';
    this.lastKeyTimestamp = 0;
  }
}

/**
 * Finds matching stock item by scanned barcode, HSN, or item ID
 */
export function matchItemByBarcode(
  items: ScannableItem[],
  scannedCode: string
): BarcodeMatchResult | null {
  const code = scannedCode.trim().toLowerCase();
  if (!code) return null;

  // 1. Exact barcode match
  const barcodeMatch = items.find(
    (item) => item.barcode && item.barcode.trim().toLowerCase() === code
  );
  if (barcodeMatch) {
    return { item: barcodeMatch, matchType: 'barcode' };
  }

  // 2. Exact item ID match
  const idMatch = items.find((item) => item.id.trim().toLowerCase() === code);
  if (idMatch) {
    return { item: idMatch, matchType: 'id' };
  }

  // 3. Exact HSN match
  const hsnMatch = items.find(
    (item) => item.hsnCode && item.hsnCode.trim().toLowerCase() === code
  );
  if (hsnMatch) {
    return { item: hsnMatch, matchType: 'hsn' };
  }

  return null;
}

/**
 * Format standard Code 128 / QR barcode label string for thermal label printers
 */
export function formatStockLabelText(options: {
  companyName: string;
  itemName: string;
  barcode: string;
  mrpPaise: number;
  formattedMrp: string;
}): string {
  return [
    options.companyName.toUpperCase(),
    options.itemName,
    `MRP: ${options.formattedMrp}`,
    `[BARCODE: ${options.barcode}]`,
  ].join('\n');
}
