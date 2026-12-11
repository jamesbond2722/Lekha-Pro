/**
 * LekhaPro: Phase P9 — Central AI Job Queue
 * Runs one heavy offline AI job (OCR / Whisper / Self-Test) at a time,
 * supports cancellation and progress events, and never blocks the UI thread.
 * Rule: Strictly <= 300 lines.
 */

export type AiJobKind = 'ocr' | 'whisper' | 'selftest';
export type AiJobStatus = 'queued' | 'running' | 'completed' | 'cancelled' | 'failed';

export interface AiJobProgress {
  jobId: string;
  kind: AiJobKind;
  status: AiJobStatus;
  stage: string;
  percent: number;
  error?: string;
}

interface InternalJob<T> {
  id: string;
  kind: AiJobKind;
  controller: AbortController;
  task: (signal: AbortSignal, report: (stage: string, percent: number) => void) => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: Error) => void;
}

export class AiJobQueue {
  private queue: Array<InternalJob<any>> = [];
  private active: InternalJob<any> | null = null;
  private listeners = new Set<(ev: AiJobProgress) => void>();
  private seq = 0;

  onProgress(listener: (ev: AiJobProgress) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(ev: AiJobProgress): void {
    for (const fn of this.listeners) {
      try {
        fn(ev);
      } catch {
        // listener errors must not break the queue
      }
    }
  }

  enqueue<T>(
    kind: AiJobKind,
    task: (signal: AbortSignal, report: (stage: string, percent: number) => void) => Promise<T>
  ): { jobId: string; promise: Promise<T> } {
    const jobId = `ai_${kind}_${++this.seq}`;
    const controller = new AbortController();

    const promise = new Promise<T>((resolve, reject) => {
      this.queue.push({ id: jobId, kind, controller, task, resolve, reject });
      this.emit({ jobId, kind, status: 'queued', stage: 'Queued', percent: 0 });
      void this.pump();
    });

    return { jobId, promise };
  }

  cancel(jobId: string): boolean {
    if (this.active && this.active.id === jobId) {
      this.active.controller.abort();
      this.emit({ jobId, kind: this.active.kind, status: 'cancelled', stage: 'Cancelled', percent: 0 });
      return true;
    }
    const idx = this.queue.findIndex((j) => j.id === jobId);
    if (idx >= 0) {
      const [removed] = this.queue.splice(idx, 1);
      removed.controller.abort();
      this.emit({ jobId, kind: removed.kind, status: 'cancelled', stage: 'Cancelled', percent: 0 });
      removed.reject(new Error('Job cancelled before starting.'));
      return true;
    }
    return false;
  }

  getState(): { activeJobId: string | null; queuedCount: number } {
    return { activeJobId: this.active?.id ?? null, queuedCount: this.queue.length };
  }

  private async pump(): Promise<void> {
    if (this.active || this.queue.length === 0) return;
    const job = this.queue.shift()!;
    this.active = job;
    this.emit({ jobId: job.id, kind: job.kind, status: 'running', stage: 'Starting', percent: 5 });

    try {
      const result = await job.task(job.controller.signal, (stage, percent) => {
        if (!job.controller.signal.aborted) {
          this.emit({
            jobId: job.id,
            kind: job.kind,
            status: 'running',
            stage,
            percent: Math.min(99, Math.max(0, Math.round(percent)))
          });
        }
      });
      if (job.controller.signal.aborted) {
        job.reject(new Error('Job cancelled.'));
      } else {
        this.emit({ jobId: job.id, kind: job.kind, status: 'completed', stage: 'Done', percent: 100 });
        job.resolve(result);
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      const status: AiJobStatus = job.controller.signal.aborted ? 'cancelled' : 'failed';
      this.emit({ jobId: job.id, kind: job.kind, status, stage: status === 'cancelled' ? 'Cancelled' : 'Failed', percent: 0, error: msg });
      job.reject(err instanceof Error ? err : new Error(msg));
    } finally {
      this.active = null;
      void this.pump();
    }
  }
}

export const sharedAiJobQueue = new AiJobQueue();
