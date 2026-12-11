import { getDbBridge } from '../services/dbBridge';
import type { ExportCellType } from '../shared/exportColumnTypes';
import type { XlsxRowKind } from './xlsxWriter';

export type ExportOutputFormat = 'xlsx' | 'csv' | 'pdf' | 'print' | 'json';
export type ExportColumnPreset = 'all' | 'simple' | 'statutory';

export interface CustomExportPayload {
  reportKey: string;
  title: string;
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  columnTypes?: ExportCellType[];
  rowKinds?: XlsxRowKind[];
  companyName?: string;
  gstin?: string;
  periodLabel?: string;
  filterSummary?: string;
  onPrint?: () => void;
}

export interface CustomExportPrefs {
  format: ExportOutputFormat;
  preset: ExportColumnPreset;
  selectedColumns: string[];
  includeCompanyHeader: boolean;
  includeTotalRows: boolean;
}

const PREF_PREFIX = 'custom_export_prefs_';

export function normalizeExportKey(rawKey: string): string {
  return (rawKey || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'report';
}

export function getPresetColumns(headers: string[], preset: ExportColumnPreset): string[] {
  if (preset === 'all') return [...headers];
  if (preset === 'simple') {
    const picked = headers.filter(
      (h) => !/narration|hsn|sac|gstin|taxable|cgst|sgst|igst|cess|opening|mode|ref|vch|doc|rate/i.test(h)
    );
    return picked.length >= Math.min(2, headers.length) ? picked : headers.slice(0, Math.min(4, headers.length));
  }
  // Statutory: prefer all accounting, GST, HSN, and value columns
  const stat = headers.filter((h) => !/narration/i.test(h));
  return stat.length > 0 ? stat : [...headers];
}

export function getDefaultExportPrefs(headers: string[]): CustomExportPrefs {
  return {
    format: 'xlsx',
    preset: 'all',
    selectedColumns: [...headers],
    includeCompanyHeader: true,
    includeTotalRows: true
  };
}

export async function loadCustomExportPrefs(
  reportKey: string,
  headers: string[]
): Promise<CustomExportPrefs> {
  const fallback = getDefaultExportPrefs(headers);
  const db = getDbBridge();
  if (!db?.getAppSettings) return fallback;
  try {
    const res = await db.getAppSettings();
    const raw = res?.success && res.data ? res.data[`${PREF_PREFIX}${normalizeExportKey(reportKey)}`] : null;
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CustomExportPrefs>;
    const validCols = Array.isArray(parsed.selectedColumns)
      ? parsed.selectedColumns.filter((c) => headers.includes(c))
      : [];
    const format: ExportOutputFormat =
      parsed.format === 'xlsx' || parsed.format === 'pdf' || parsed.format === 'print' || parsed.format === 'json'
        ? parsed.format
        : 'csv';
    const preset: ExportColumnPreset =
      parsed.preset === 'simple' || parsed.preset === 'statutory' ? parsed.preset : 'all';
    return {
      format,
      preset,
      selectedColumns: validCols.length > 0 ? validCols : [...headers],
      includeCompanyHeader:
        typeof parsed.includeCompanyHeader === 'boolean' ? parsed.includeCompanyHeader : fallback.includeCompanyHeader,
      includeTotalRows:
        typeof parsed.includeTotalRows === 'boolean' ? parsed.includeTotalRows : fallback.includeTotalRows
    };
  } catch {
    return fallback;
  }
}

export async function saveCustomExportPrefs(reportKey: string, prefs: CustomExportPrefs): Promise<void> {
  const db = getDbBridge();
  if (!db?.setAppSetting) return;
  try {
    await db.setAppSetting(`${PREF_PREFIX}${normalizeExportKey(reportKey)}`, JSON.stringify(prefs));
  } catch {
    // Non-blocking export UI preference write
  }
}
