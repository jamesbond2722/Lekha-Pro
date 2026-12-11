/**
 * LekhaPro: Phase P9 — AI Foundation (Job Queue & Model Manager) Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { AiJobQueue, type AiJobProgress } from '../electron/engine/ai/jobQueue';
import { inspectAiModels, runAiFoundationSelfTest } from '../electron/engine/ai/modelManager';

describe('Phase P9: AI Foundation (Job Queue, Model Manager, Self-Test)', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro_p9_'));
  });

  afterEach(() => {
    if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('runs heavy AI jobs one at a time in FIFO order and emits progress events', async () => {
    const queue = new AiJobQueue();
    const order: string[] = [];
    const events: AiJobProgress[] = [];
    queue.onProgress((ev) => events.push(ev));

    const j1 = queue.enqueue('ocr', async (_sig, report) => {
      order.push('start-1');
      report('Reading PDF', 50);
      await new Promise((r) => setTimeout(r, 20));
      order.push('end-1');
      return 'ok-1';
    });

    const j2 = queue.enqueue('whisper', async () => {
      order.push('start-2');
      order.push('end-2');
      return 'ok-2';
    });

    const [r1, r2] = await Promise.all([j1.promise, j2.promise]);
    expect(r1).toBe('ok-1');
    expect(r2).toBe('ok-2');
    expect(order).toEqual(['start-1', 'end-1', 'start-2', 'end-2']);
    expect(events.some((e) => e.stage === 'Reading PDF' && e.percent === 50)).toBe(true);
  });

  it('supports cancelling a queued AI job before it starts', async () => {
    const queue = new AiJobQueue();
    const j1 = queue.enqueue('ocr', async () => {
      await new Promise((r) => setTimeout(r, 30));
      return 'done';
    });
    const j2 = queue.enqueue('whisper', async () => 'should-not-run');

    expect(queue.cancel(j2.jobId)).toBe(true);
    await expect(j2.promise).rejects.toThrow(/cancelled/i);
    expect(await j1.promise).toBe('done');
  });

  it('inspects models with SHA-256 and reports plain-English self-test stages', () => {
    const ocrDir = path.join(tempDir, 'ocr');
    fs.mkdirSync(ocrDir, { recursive: true });
    fs.writeFileSync(path.join(ocrDir, 'eng.traineddata'), 'dummy-ocr-bytes');

    const inv = inspectAiModels({ includeSha256: true, customRoot: tempDir });
    const eng = inv.models.find((m) => m.id === 'tess_eng');
    expect(eng?.installed).toBe(true);
    expect(eng?.sha256?.length).toBe(64);

    const stages = runAiFoundationSelfTest(tempDir);
    expect(stages.find((s) => s.component === 'ocr')?.ok).toBe(true);
    expect(stages.find((s) => s.component === 'whisper')?.ok).toBe(false);
  });
});
