/**
 * LekhaPro: Background Worker Bridge
 * Manages background thread execution and IPC with cancellation.
 * Rule: Strictly < 300 lines.
 */

import { Worker } from 'worker_threads';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (reason?: any) => void;
  timeoutTimer?: NodeJS.Timeout;
}

let workerInstance: Worker | null = null;
const pendingMap = new Map<string, PendingRequest>();

export function resolveDbWorkerPath(): string {
  const sameDirCjs = path.resolve(__dirname, './dbWorker.cjs');
  if (fs.existsSync(sameDirCjs)) return sameDirCjs;
  const distCjs = path.resolve(__dirname, '../../dist-electron/dbWorker.cjs');
  if (fs.existsSync(distCjs)) return distCjs;
  return path.resolve(__dirname, './dbWorker.ts');
}

export function getOrCreateWorker(): Worker {
  if (!workerInstance) {
    const workerPath = resolveDbWorkerPath();
    workerInstance = new Worker(workerPath, {
      execArgv: ['--loader', 'ts-node/esm/transpile-only'].filter(() => false)
    });

    workerInstance.on('message', (msg: { id: string; success: boolean; data?: any; error?: string }) => {
      const pending = pendingMap.get(msg.id);
      if (pending) {
        if (pending.timeoutTimer) clearTimeout(pending.timeoutTimer);
        pendingMap.delete(msg.id);
        if (msg.success) {
          pending.resolve(msg.data);
        } else {
          pending.reject(new Error(msg.error || 'Worker execution failed'));
        }
      }
    });

    workerInstance.on('error', (err) => {
      console.error('Database Worker error:', err);
      for (const [, req] of pendingMap.entries()) {
        if (req.timeoutTimer) clearTimeout(req.timeoutTimer);
        req.reject(err);
      }
      pendingMap.clear();
      terminateWorker();
    });

    workerInstance.on('exit', (code) => {
      if (code !== 0) {
        console.warn(`Database Worker stopped with exit code ${code}`);
      }
      workerInstance = null;
    });
  }

  return workerInstance;
}

export function terminateWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
}

export function executeOnWorker<T>(
  action: string,
  payload: any,
  timeoutMs: number = 30000
): { promise: Promise<T>; cancel: () => void } {
  const id = `req_${crypto.randomUUID()}`;
  let cancelFn: () => void = () => {};

  const promise = new Promise<T>((resolve, reject) => {
    try {
      const worker = getOrCreateWorker();

      const timeoutTimer = setTimeout(() => {
        if (pendingMap.has(id)) {
          pendingMap.delete(id);
          reject(new Error(`Worker task timed out after ${timeoutMs}ms.`));
        }
      }, timeoutMs);

      pendingMap.set(id, { resolve, reject, timeoutTimer });

      cancelFn = () => {
        if (pendingMap.has(id)) {
          const req = pendingMap.get(id);
          if (req?.timeoutTimer) clearTimeout(req.timeoutTimer);
          pendingMap.delete(id);
          reject(new Error('Task cancelled by caller.'));
        }
      };

      worker.postMessage({ id, action, payload });
    } catch (err) {
      reject(err);
    }
  });

  return { promise, cancel: cancelFn };
}
