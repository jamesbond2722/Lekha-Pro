/**
 * Phase P10 (Step 0 — Diagnose F7):
 * Stage-by-stage diagnostic tracker for the offline Scan Bill pipeline.
 * Never hides failures behind a generic "No readable text" message.
 */

export type ScanStageId =
  | 'read_bytes'
  | 'pdf_open'
  | 'pdf_text_layer'
  | 'ocr_route'
  | 'ocr_init'
  | 'ocr_words'
  | 'extract_fields';

export interface ScanStageEntry {
  stage: ScanStageId;
  label: string;
  ok: boolean;
  detail: string;
  ms?: number;
}

export interface ScanDiagnosticsReport {
  fileName: string;
  kind: string;
  stages: ScanStageEntry[];
  failedStage?: ScanStageEntry;
}

export class ScanStageTracker {
  private stages: ScanStageEntry[] = [];
  private startedAt = Date.now();

  constructor(private readonly fileName: string, private readonly kind: string) {}

  record(stage: ScanStageId, label: string, ok: boolean, detail: string): ScanStageEntry {
    const entry: ScanStageEntry = {
      stage,
      label,
      ok,
      detail,
      ms: Math.max(0, Date.now() - this.startedAt)
    };
    this.stages.push(entry);
    return entry;
  }

  report(): ScanDiagnosticsReport {
    const failedStage = this.stages.find((s) => !s.ok);
    return {
      fileName: this.fileName,
      kind: this.kind,
      stages: [...this.stages],
      failedStage
    };
  }

  formatFailure(fallback: string): string {
    const failed = this.stages.find((s) => !s.ok);
    if (!failed) return fallback;
    return `[${failed.label}] ${failed.detail}`;
  }
}

/**
 * Checks whether local offline OCR assets (worker.min.js and eng.traineddata)
 * are reachable from the renderer's base URI.
 */
export async function probeOcrAssetUrls(
  baseUrl: string,
  langs: string[] = ['eng'],
  fetchFn: typeof fetch = fetch
): Promise<{ ok: boolean; missing: string[] }> {
  const missing: string[] = [];
  const targets = [
    `${baseUrl}worker.min.js`,
    ...langs.map((l) => `${baseUrl}lang/${l}.traineddata`)
  ];
  for (const url of targets) {
    try {
      const res = await fetchFn(url, { method: 'HEAD' });
      if (!res.ok) missing.push(url);
    } catch {
      missing.push(url);
    }
  }
  return { ok: missing.length === 0, missing };
}
