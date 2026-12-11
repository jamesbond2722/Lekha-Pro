import { getDbBridge } from './dbBridge';
import { decodeTallyXmlBuffer } from './tallyXmlSanitizer';
import { mergeTallyBundles, parseTallyXmlDocument } from './tallyXmlParser';
import type { TallyParsedBundle } from '../shared/tallyImportTypes';

export interface LoadedXlsxSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export type LoadedMigrationFileResult =
  | { kind: 'csv'; fileName: string; text: string }
  | { kind: 'xlsx'; fileName: string; sheets: LoadedXlsxSheet[] }
  | {
      kind: 'xml';
      nextLoaded: Array<{ name: string; bundle: TallyParsedBundle }>;
      merged: TallyParsedBundle;
      sourceLabel: string;
    };

/**
 * Loads one or more user-selected migration files (.xlsx, .csv/.tsv/.txt, or .xml)
 * into the appropriate Migration Center payload without blocking the UI.
 */
export async function loadMigrationFiles(
  fileList: File[],
  existingXmlFiles: Array<{ name: string; bundle: TallyParsedBundle }>
): Promise<LoadedMigrationFileResult> {
  const xlsxFile = fileList.find((f) => /\.(xlsx|xls)$/i.test(f.name));
  if (xlsxFile) {
    const bridge = getDbBridge();
    if (!bridge?.parseXlsxFile) {
      throw new Error('Direct Excel (.xlsx) import requires the LekhaPro desktop app. In browser mode, save as CSV or copy-paste cells.');
    }
    const buffer = await xlsxFile.arrayBuffer();
    const res = await bridge.parseXlsxFile(xlsxFile.name, new Uint8Array(buffer));
    if (!res?.success || !Array.isArray(res.sheets) || res.sheets.length === 0) {
      throw new Error(res?.error || `Could not read any data sheets from ${xlsxFile.name}.`);
    }
    return { kind: 'xlsx', fileName: xlsxFile.name, sheets: res.sheets };
  }

  const csvFile = fileList.find((f) => /\.(csv|tsv|txt)$/i.test(f.name));
  if (csvFile) {
    const text = await csvFile.text();
    return { kind: 'csv', fileName: csvFile.name, text };
  }

  const nextLoaded = [...existingXmlFiles];
  for (const file of fileList) {
    const buffer = await file.arrayBuffer();
    const xmlText = decodeTallyXmlBuffer(buffer);
    const parsed = parseTallyXmlDocument(xmlText);
    const existingIdx = nextLoaded.findIndex((item) => item.name === file.name);
    if (existingIdx >= 0) nextLoaded[existingIdx] = { name: file.name, bundle: parsed };
    else nextLoaded.push({ name: file.name, bundle: parsed });
  }
  const merged = mergeTallyBundles(nextLoaded.map((item) => item.bundle));
  return {
    kind: 'xml',
    nextLoaded,
    merged,
    sourceLabel: nextLoaded.map((f) => f.name).join(' + ')
  };
}
