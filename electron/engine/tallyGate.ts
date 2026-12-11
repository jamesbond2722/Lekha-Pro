/**
 * TallyGate: sequential single-flight HTTP gate for TallyPrime Port 9000.
 * Adapted from review feedback:
 *  - Strictly 1 request in flight (FIFO queue)
 *  - Soft timeout reports "slow" without killing Tally mid-export
 *  - Hard timeout abandons and drains via a tiny ping before next request
 *  - Adaptive pause between requests so TallyPrime UI stays responsive
 */
import * as http from 'http';
import { TallyError } from './tallyErrors';
import { buildPingXml } from './liveTallyQueries';

export type GateEventType = 'request' | 'slow' | 'abandoned' | 'draining' | 'idle';

export interface GateEvent {
  type: GateEventType;
  label: string;
  ms?: number;
}

export interface GateOptions {
  port: number;
  host?: string;
  softTimeoutMs?: number;
  hardTimeoutMs?: number;
  idleMaxWaitMs?: number;
  minGapMs?: number;
  maxResponseBytes?: number;
  transport?: typeof http.request;
  sleep?: (ms: number) => Promise<void>;
  isCancelled?: () => boolean;
  onEvent?: (e: GateEvent) => void;
}

export interface GateResponse {
  text: string;
  ms: number;
  bytes: number;
}

export interface GateStats {
  requests: number;
  totalMs: number;
  maxMs: number;
  slow: number;
  abandoned: number;
}

const realSleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function decodeBody(buf: Buffer): string {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
  if (buf.length >= 4 && buf[0] === 0xfe && buf[1] === 0xff) {
    const body = Buffer.from(buf.subarray(2, 2 + ((buf.length - 2) & ~1)));
    body.swap16();
    return body.toString('utf16le');
  }
  return buf.toString('utf8');
}

export function sanitizeTallyXml(text: string): string {
  return text
    .replace(/&#0*4;/gi, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function throwIfTallyReportedError(text: string, label: string): void {
  const m = /<LINEERROR\b[^>]*>([\s\S]*?)<\/LINEERROR>/i.exec(text);
  const hasData = /<(VOUCHER|LEDGER|GROUP|STOCKITEM|COMPANY|COLLECTION)\b/i.test(text);
  if (m && !hasData) {
    throw new TallyError('TALLY_ERROR', m[1].replace(/<[^>]*>/g, '').trim() || 'Unknown TallyPrime error', {
      retryable: false,
      label
    });
  }
  const r = /^\s*<RESPONSE>([\s\S]*?)<\/RESPONSE>\s*$/i.exec(text);
  if (r && !hasData) {
    throw new TallyError('TALLY_ERROR', r[1].trim() || 'Unknown request', { retryable: false, label });
  }
}

export class TallyGate {
  readonly stats: GateStats = { requests: 0, totalMs: 0, maxMs: 0, slow: 0, abandoned: 0 };
  private readonly port: number;
  private readonly host: string;
  private readonly softTimeoutMs: number;
  private readonly hardTimeoutMs: number;
  private readonly idleMaxWaitMs: number;
  private readonly minGapMs: number;
  private readonly maxResponseBytes: number;
  private readonly transport: typeof http.request;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly isCancelled?: () => boolean;
  private readonly onEvent?: (e: GateEvent) => void;

  private tail: Promise<unknown> = Promise.resolve();
  private needsDrain = false;
  private lastEnd = 0;
  private lastMs = 0;

  constructor(options: GateOptions) {
    this.port = options.port;
    this.host = options.host ?? '127.0.0.1';
    this.softTimeoutMs = options.softTimeoutMs ?? 45_000;
    this.hardTimeoutMs = options.hardTimeoutMs ?? 300_000;
    this.idleMaxWaitMs = options.idleMaxWaitMs ?? 600_000;
    this.minGapMs = options.minGapMs ?? 250;
    this.maxResponseBytes = options.maxResponseBytes ?? 128 * 1024 * 1024;
    this.transport = options.transport ?? http.request;
    this.sleep = options.sleep ?? realSleep;
    this.isCancelled = options.isCancelled;
    this.onEvent = options.onEvent;
  }

  request(xml: string, label: string, per?: { softTimeoutMs?: number; hardTimeoutMs?: number }): Promise<GateResponse> {
    const run = (): Promise<GateResponse> => this.runOne(xml, label, per);
    const p = this.tail.then(run);
    this.tail = p.catch(() => undefined);
    return p;
  }

  waitUntilIdle(): Promise<void> {
    const run = (): Promise<void> => this.drain();
    const p = this.tail.then(run);
    this.tail = p.catch(() => undefined);
    return p;
  }

  private emit(e: GateEvent): void {
    try {
      this.onEvent?.(e);
    } catch {
      // non-fatal progress hook
    }
  }

  private checkCancel(label: string): void {
    if (this.isCancelled?.()) throw new TallyError('CANCELLED', 'Cancelled by user', { retryable: false, label });
  }

  private async runOne(xml: string, label: string, per?: { softTimeoutMs?: number; hardTimeoutMs?: number }): Promise<GateResponse> {
    this.checkCancel(label);
    if (this.needsDrain) await this.drain();
    await this.pace();
    this.checkCancel(label);
    this.emit({ type: 'request', label });
    try {
      const res = await this.post(xml, label, per);
      this.stats.requests += 1;
      this.stats.totalMs += res.ms;
      this.stats.maxMs = Math.max(this.stats.maxMs, res.ms);
      this.lastMs = res.ms;
      return res;
    } finally {
      this.lastEnd = Date.now();
    }
  }

  private async pace(): Promise<void> {
    const gap = Math.max(this.minGapMs, Math.min(2500, Math.round(this.lastMs * 0.15)));
    const wait = this.lastEnd + gap - Date.now();
    if (this.lastEnd > 0 && wait > 0) await this.sleep(wait);
  }

  private async drain(): Promise<void> {
    this.emit({ type: 'draining', label: 'Waiting for TallyPrime to finish its current work' });
    await this.post(buildPingXml(), 'idle-probe', { softTimeoutMs: 5000, hardTimeoutMs: this.idleMaxWaitMs });
    this.needsDrain = false;
    this.emit({ type: 'idle', label: 'TallyPrime is free' });
  }

  private post(xml: string, label: string, per?: { softTimeoutMs?: number; hardTimeoutMs?: number }): Promise<GateResponse> {
    const soft = per?.softTimeoutMs ?? this.softTimeoutMs;
    const hard = per?.hardTimeoutMs ?? this.hardTimeoutMs;
    const maxBytes = this.maxResponseBytes;
    const body = Buffer.from(xml, 'utf8');

    return new Promise<GateResponse>((resolve, reject) => {
      const started = Date.now();
      let settled = false;
      // eslint-disable-next-line prefer-const
      let softTimer: ReturnType<typeof setTimeout> | undefined;
      // eslint-disable-next-line prefer-const
      let hardTimer: ReturnType<typeof setTimeout> | undefined;

      const finish = (fn: () => void): void => {
        if (settled) return;
        settled = true;
        if (softTimer) clearTimeout(softTimer);
        if (hardTimer) clearTimeout(hardTimer);
        fn();
      };

      const req = this.transport(
        {
          hostname: this.host,
          port: this.port,
          path: '/',
          method: 'POST',
          headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Content-Length': body.length },
          timeout: hard
        },
        (res) => {
          const chunks: Buffer[] = [];
          let total = 0;
          let tooLarge = false;
          res.on('data', (c: Buffer | string) => {
            const piece = Buffer.isBuffer(c) ? c : Buffer.from(c);
            total += piece.length;
            if (total > maxBytes) tooLarge = true;
            else chunks.push(piece);
          });
          res.on('end', () => {
            finish(() => {
              const ms = Date.now() - started;
              if (tooLarge) {
                reject(new TallyError('TOO_LARGE', `Response was larger than ${Math.round(maxBytes / 1048576)} MB`, { label }));
                return;
              }
              try {
                const text = sanitizeTallyXml(decodeBody(Buffer.concat(chunks)));
                if (!text.trim()) {
                  reject(new TallyError('BAD_RESPONSE', 'TallyPrime sent an empty answer', { label }));
                  return;
                }
                throwIfTallyReportedError(text, label);
                resolve({ text, ms, bytes: total });
              } catch (e) {
                reject(e);
              }
            });
          });
          res.on('error', (e: Error) => finish(() => reject(new TallyError('UNREACHABLE', e.message, { retryable: false, label }))));
        }
      );

      softTimer = setTimeout(() => {
        this.stats.slow += 1;
        this.emit({ type: 'slow', label, ms: soft });
      }, soft);

      const abandonTimeout = (msg: string) => {
        finish(() => {
          this.needsDrain = true;
          this.stats.abandoned += 1;
          this.emit({ type: 'abandoned', label, ms: hard });
          reject(new TallyError('TIMEOUT', msg, { label }));
          try {
            req.destroy();
          } catch {
            // already closed
          }
        });
      };

      req.on('timeout', () => abandonTimeout(`Timed out after ${Math.round(hard / 1000)}s waiting for TallyPrime`));

      hardTimer = setTimeout(() => abandonTimeout(`Timed out after ${Math.round(hard / 1000)}s waiting for TallyPrime`), hard);

      req.on('error', (e: NodeJS.ErrnoException) => {
        finish(() => {
          const code = e.code ?? '';
          const unreachable = /ECONNREFUSED|ECONNRESET|EPIPE/.test(code) || /socket hang up/i.test(e.message);
          reject(new TallyError(unreachable ? 'UNREACHABLE' : 'BAD_RESPONSE', e.message, { retryable: !unreachable, label }));
        });
      });

      req.write(body);
      req.end();
    });
  }
}
