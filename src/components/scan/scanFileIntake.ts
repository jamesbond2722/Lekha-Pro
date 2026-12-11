import {
  SCAN_HEAD_BYTES,
  UNSUPPORTED_MESSAGE,
  checkScanFileSize,
  detectScanFileKind,
  type ScanFileKind,
} from './scanFileTypes';

export interface FileInspection {
  kind: ScanFileKind;
  error?: string;
}

/** Looks at the start of a real File (browser only) and decides its kind and whether it is allowed. */
export async function inspectScanFile(file: File): Promise<FileInspection> {
  try {
    const head = new Uint8Array(await file.slice(0, SCAN_HEAD_BYTES).arrayBuffer());
    const kind = detectScanFileKind(file.name, file.type, head);
    const sizeError = checkScanFileSize(file.name, file.size);
    if (sizeError) return { kind, error: sizeError };
    if (kind === 'unsupported') return { kind, error: UNSUPPORTED_MESSAGE };
    return { kind };
  } catch (e: any) {
    return {
      kind: 'unsupported',
      error: `"${file.name}" could not be opened (${e?.message || 'unknown reason'}). Please add it again.`,
    };
  }
}
