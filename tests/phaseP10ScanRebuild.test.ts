/**
 * LekhaPro: Phase P10 — Scan Pipeline Diagnostics & Stale Placeholder Removal Tests
 */

import { describe, it, expect, vi } from 'vitest';
import { ScanStageTracker, probeOcrAssetUrls } from '../src/components/scan/scanDiagnostics';
import { scannedPagesMessage, readBillFile } from '../src/components/scan/readBillFile';

describe('Phase P10: Scan Pipeline Stage Diagnostics & Placeholder Removal', () => {
  it('removes stale "coming in next step" placeholder from scannedPagesMessage', () => {
    const msg = scannedPagesMessage([0, 2]);
    expect(msg).not.toMatch(/next step/i);
    expect(msg).toContain('1, 3');
  });

  it('tracks stage-by-stage diagnostics and formats the exact failing stage', () => {
    const tracker = new ScanStageTracker('invoice.pdf', 'pdf');
    tracker.record('read_bytes', 'Stage 1: Read File', true, 'Read 12000 bytes.');
    tracker.record('pdf_open', 'Stage 2: Open PDF', false, 'Password protected.');
    const rep = tracker.report();
    expect(rep.failedStage?.stage).toBe('pdf_open');
    expect(tracker.formatFailure('fallback')).toBe('[Stage 2: Open PDF] Password protected.');
  });

  it('probes local OCR asset URLs and reports missing traineddata cleanly', async () => {
    const mockFetch = vi.fn().mockImplementation(async (url: string) => ({
      ok: url.endsWith('worker.min.js')
    })) as unknown as typeof fetch;

    const res = await probeOcrAssetUrls('app://./ocr/', ['eng', 'kan'], mockFetch);
    expect(res.ok).toBe(false);
    expect(res.missing).toEqual([
      'app://./ocr/lang/eng.traineddata',
      'app://./ocr/lang/kan.traineddata'
    ]);
  });

  it('reports Stage 1 error cleanly on empty image file', async () => {
    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    let diagReport: any = null;
    await expect(
      readBillFile(emptyFile, 'image', () => undefined, {
        onDiagnostics: (r) => {
          diagReport = r;
        }
      })
    ).rejects.toThrow(/Stage 1: Read File/);
    expect(diagReport?.failedStage?.stage).toBe('read_bytes');
  });
});
