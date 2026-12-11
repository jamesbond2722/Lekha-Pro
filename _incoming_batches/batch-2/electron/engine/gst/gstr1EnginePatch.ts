/**
 * gstr1EnginePatch.ts
 * ---------------------------------------------------------------------------
 * Pure helper for gstr1Engine.ts to force IGST = 0% on EXPWOP / SEZWOP lines
 * while preserving the taxable value in GSTR-1 6A/6B and GSTR-3B 3.1(b).
 *
 * Antigravity wiring (see MERGE_PATCH_BATCH_2.md Block 6):
 *   In `gstr1Engine.ts`, right before lines are bucketed into 6A/6B, call
 *   `applyExportIgstZero(voucherLines, exportType)` and use the returned
 *   lines. Any positive igst on EXPWOP / SEZWOP is a bug that must be
 *   surfaced to the accountant (the warning is returned for the UI to show).
 *
 * Integer paise only. Never throws.
 * ---------------------------------------------------------------------------
 */
import type { ExportType, StatutoryWarning } from '../../../src/shared/gstBatch2Types';

export interface VoucherGstLineLike {
  igst_paise?: number;
  igstPaise?: number;
  cgst_paise?: number;
  cgstPaise?: number;
  sgst_paise?: number;
  sgstPaise?: number;
  taxable_paise?: number;
  taxablePaise?: number;
  rate_bp?: number;
  rateBp?: number;
  [key: string]: unknown;
}

export interface ExportZeroResult<T extends VoucherGstLineLike> {
  lines: T[];
  warnings: StatutoryWarning[];
  /** True when at least one line had positive IGST zeroed out. */
  zeroed: boolean;
}

function readPaise<T extends VoucherGstLineLike>(line: T, snake: keyof T, camel: string): number {
  const v = (line[snake] ?? (line as Record<string, unknown>)[camel]) as number | undefined;
  return Number.isInteger(v) ? (v as number) : 0;
}

/**
 * For EXPWOP / SEZWOP: force IGST, CGST, SGST to 0 on every line while
 * preserving taxable value and rate_bp (so GSTR-1 6B can still report the
 * rate, only the tax is 0). Rate is preserved because IGST is already 0 by
 * statute â€” showing 0% would mislead GSTR-1 consumers.
 *
 * For EXPWP / SEZWP: no change (IGST payable at normal rate).
 * For DEEMED_EXPORT: no change here (dealt with separately by deemed-export
 * rules which can be added in a later batch without touching this helper).
 */
export function applyExportIgstZero<T extends VoucherGstLineLike>(
  lines: T[],
  exportType: ExportType | null,
): ExportZeroResult<T> {
  const warnings: StatutoryWarning[] = [];

  if (exportType !== 'EXPWOP' && exportType !== 'SEZWOP') {
    return { lines, warnings, zeroed: false };
  }

  let zeroed = false;
  const next = lines.map((line) => {
    const igst = readPaise(line, 'igst_paise', 'igstPaise');
    const cgst = readPaise(line, 'cgst_paise', 'cgstPaise');
    const sgst = readPaise(line, 'sgst_paise', 'sgstPaise');
    if (igst === 0 && cgst === 0 && sgst === 0) return line;
    zeroed = true;

    const patched: T = { ...line };
    // Zero out tax without touching taxable_paise / rate_bp (they stay for 6A/6B).
    if ('igst_paise' in line) (patched as VoucherGstLineLike).igst_paise = 0;
    if ('igstPaise' in line) (patched as VoucherGstLineLike).igstPaise = 0;
    if ('cgst_paise' in line) (patched as VoucherGstLineLike).cgst_paise = 0;
    if ('cgstPaise' in line) (patched as VoucherGstLineLike).cgstPaise = 0;
    if ('sgst_paise' in line) (patched as VoucherGstLineLike).sgst_paise = 0;
    if ('sgstPaise' in line) (patched as VoucherGstLineLike).sgstPaise = 0;
    return patched;
  });

  if (zeroed) {
    warnings.push({
      code: 'EXPORT_IGST_ZEROED',
      severity: 'info',
      title: 'Export under LUT â€” IGST zeroed',
      message:
        'One or more lines carried positive IGST but the export type is ' +
        exportType +
        '. IGST has been set to 0 in GSTR-1 6A/6B. Taxable value and rate are preserved.',
      citation: 'Rule 96A CGST Rules / Sec 16 IGST Act',
    });
  }

  return { lines: next, warnings, zeroed };
}
