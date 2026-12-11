/**
 * statutoryTypes.ts
 * ---------------------------------------------------------------------------
 * Shared types for the statutory directory (HSN/SAC, TDS, TCS, GST rates)
 * and the pack importer. Self-contained so Batch 5 can import without
 * pulling Batch 4 engine code.
 * ---------------------------------------------------------------------------
 */

export interface HsnSacRecord {
  code: string;
  description: string;
  chapter: number;
  isService: boolean;
  rateBp: number;
  cessBp: number;
  unitOfMeasure?: string | null;
  isUserOverride: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  sourceNote?: string | null;
  verifiedOn?: string | null;
}

export interface HsnSearchQuery {
  q: string;
  limit?: number;
  isService?: boolean;
  chapter?: number;
  includeUserOverridesOnly?: boolean;
}

export interface HsnSearchHit {
  code: string;
  description: string;
  chapter: number;
  isService: boolean;
  rateBp: number;
  cessBp: number;
  isUserOverride: boolean;
  /** FTS5 rank (lower is better); not exposed to accountants. */
  rank: number;
}

export type StatutoryPackKind = 'HSN' | 'TDS' | 'TCS' | 'GST_RATE';

export interface StatutoryPackRow {
  /** Unique key: HSN code for HSN/GST_RATE; section code for TDS/TCS. */
  key: string;
  /** Human-facing description / nature of payment. */
  description: string;
  /** Integer rate in basis points Ã— 100 (e.g. 1800 = 18%). */
  rateBp: number;
  /** Integer cess in basis points Ã— 100. */
  cessBp?: number;
  /** HSN-specific: chapter number (auto-derived if omitted). */
  chapter?: number;
  /** HSN-specific: true if SAC (services). */
  isService?: boolean;
  /** TDS/TCS-specific. */
  thresholdSinglePaise?: number;
  thresholdAnnualPaise?: number;
  rateBpNoPan?: number;
  sourceNote?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
}

export type StatutoryPackDiffStatus = 'added' | 'updated' | 'skippedDueToUserOverride' | 'unchanged';

export interface StatutoryPackDiffRow {
  key: string;
  description: string;
  rateBp: number;
  status: StatutoryPackDiffStatus;
  /** Existing rate on disk (before import) or null if new. */
  previousRateBp: number | null;
  isUserOverride: boolean;
}

export interface StatutoryPackPreview {
  packKind: StatutoryPackKind;
  sourceName: string;
  sourceHash: string;
  added: number;
  updated: number;
  skippedDueToUserOverride: number;
  unchanged: number;
  rows: StatutoryPackDiffRow[];
  warnings: StatutoryPackWarning[];
}

export interface StatutoryPackWarning {
  code: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
  rowKey?: string;
}

export interface StatutoryPackCommitResult {
  ok: boolean;
  packKind: StatutoryPackKind;
  added: number;
  updated: number;
  skippedDueToUserOverride: number;
  historyId: string;
  error?: string;
}

export interface StatutoryPackSource {
  kind: 'csv' | 'xlsx' | 'json' | 'pasted_text';
  sourceName: string;
  /** For CSV/XLSX/JSON. */
  rawText?: string;
  /** For XLSX: pre-parsed sheet (caller runs xlsxReader.ts). */
  sheetHeaders?: string[];
  sheetRows?: string[][];
}

export interface StatutoryPackImportOptions {
  packKind: StatutoryPackKind;
  performedBy: string;
  /** When true, rows with is_user_override=1 are overwritten. Default false. */
  force?: boolean;
  /** Optional effective date filter (only rows matching are imported). */
  effectiveOnOrBefore?: string;
}
