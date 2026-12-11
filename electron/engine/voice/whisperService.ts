import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as net from 'net';
import * as crypto from 'crypto';
import { spawn, type ChildProcess } from 'child_process';
import { isAudioTooQuiet, sanitizeWhisperTranscript } from './whisperGuard';

export type WhisperModelChoice = 'base' | 'small' | 'large-v3-turbo';
export type WhisperLanguageChoice = 'en' | 'hi' | 'kn' | 'auto';

export interface TranscribeOptions {
  language?: WhisperLanguageChoice;
  model?: WhisperModelChoice;
  hintWords?: string[];
  timeoutMs?: number;
  resourceDir?: string;
  skipEnergyCheck?: boolean;
}

export interface WhisperReadyStatus {
  ok: boolean;
  reason?: string;
  binaryPath?: string;
  serverPath?: string;
  modelPath?: string;
}

const SAMPLE_RATE = 16000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const MAX_AUDIO_SECONDS = 25;
const MAX_PCM_BYTES = SAMPLE_RATE * 2 * MAX_AUDIO_SECONDS;
const SERVER_IDLE_MS = 5 * 60 * 1000;

export function buildWavHeader(pcmByteLength: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = SAMPLE_RATE * CHANNELS * (BITS_PER_SAMPLE / 8);
  const blockAlign = CHANNELS * (BITS_PER_SAMPLE / 8);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmByteLength, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(CHANNELS, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(BITS_PER_SAMPLE, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmByteLength, 40);
  return header;
}

/** Adaptive timeout: at least 20s, or 4x the audio duration + 5s for weak CPUs. */
export function computeAdaptiveTimeoutMs(pcmByteLength: number, overrideMs?: number): number {
  if (overrideMs && overrideMs > 0) return overrideMs;
  const audioSeconds = pcmByteLength / (SAMPLE_RATE * 2);
  return Math.max(20000, Math.round(audioSeconds * 4000) + 5000);
}

/** Returns an ASCII-safe temp directory so native binaries never choke on non-ASCII Windows usernames. */
export function resolveAsciiTempDir(): string {
  const candidates = [
    process.env.LEKHA_TMP_DIR,
    process.platform === 'win32' ? 'C:\\ProgramData\\LekhaPro\\tmp' : '/tmp/lekhapro-voice',
    path.join(os.tmpdir(), 'lekhapro-voice'),
  ].filter(Boolean) as string[];

  for (const dir of candidates) {
    if (/^[\x20-\x7E]+$/.test(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      } catch (err) {
        console.warn('[whisperService] Temp dir candidate unavailable:', dir, err instanceof Error ? err.message : String(err));
      }
    }
  }
  return os.tmpdir();
}

/** Prioritizes recency-ranked hint words to fit comfortably inside Whisper's ~220-token prompt window. */
export function buildWhisperPrompt(hintWords: string[] = []): string {
  const baseTerms = [
    'rupees', 'received', 'paid', 'cash', 'bank', 'UPI', 'cheque',
    'balance', 'outstanding', 'sales', 'purchases', 'GST', 'stock', 'today', 'yesterday',
  ];
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of [...hintWords.slice(0, 60), ...baseTerms]) {
    const token = String(raw || '')
      .replace(/[\r\n\t"';|&<>`$]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!token) continue;
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(token);
  }
  return cleaned.join(', ').slice(0, 750);
}

export function buildWhisperArgs(params: {
  modelPath: string;
  wavPath: string;
  language: WhisperLanguageChoice;
  prompt: string;
}): string[] {
  const args = [
    '-m', params.modelPath,
    '-f', params.wavPath,
    '-l', params.language || 'en',
    '-nt',
    '-np',
  ];
  if (params.prompt.trim()) {
    args.push('--prompt', params.prompt.trim());
  }
  return args;
}

export function resolveWhisperPaths(resourceDir?: string, model: WhisperModelChoice = 'base'): {
  binaryPath: string;
  serverPath: string;
  modelPath: string;
} {
  const roots = [
    resourceDir,
    process.resourcesPath ? path.join(process.resourcesPath, 'whisper') : '',
    path.join(process.cwd(), 'resources', 'whisper'),
    path.join(__dirname, '..', '..', '..', 'resources', 'whisper'),
  ].filter(Boolean) as string[];

  const exeName = process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli';
  const srvName = process.platform === 'win32' ? 'whisper-server.exe' : 'whisper-server';
  const modelCandidates =
    model === 'large-v3-turbo'
      ? ['ggml-large-v3-turbo-q5_0.bin', 'ggml-large-v3-turbo.bin']
      : model === 'small'
        ? ['ggml-small-q5_1.bin', 'ggml-small.bin']
        : ['ggml-base.bin'];
  const modelFile = modelCandidates[0];

  for (const root of roots) {
    const bin = path.join(root, exeName);
    const srv = path.join(root, srvName);
    const mod =
      modelCandidates.map((f) => path.join(root, f)).find((p) => fs.existsSync(p)) ||
      modelCandidates.map((f) => path.join(root, 'models', f)).find((p) => fs.existsSync(p)) ||
      path.join(root, 'models', modelFile);
    if ((fs.existsSync(bin) || fs.existsSync(srv)) && fs.existsSync(mod)) {
      return { binaryPath: bin, serverPath: srv, modelPath: mod };
    }
  }
  const fallbackRoot = roots[0] || path.join(process.cwd(), 'resources', 'whisper');
  return {
    binaryPath: path.join(fallbackRoot, exeName),
    serverPath: path.join(fallbackRoot, srvName),
    modelPath: path.join(fallbackRoot, 'models', modelFile),
  };
}

export function checkWhisperReady(resourceDir?: string, model: WhisperModelChoice = 'base'): WhisperReadyStatus {
  const { binaryPath, serverPath, modelPath } = resolveWhisperPaths(resourceDir, model);
  if (!fs.existsSync(binaryPath) && !fs.existsSync(serverPath)) {
    return {
      ok: false,
      reason: `Offline speech binary not found at ${binaryPath}. Place whisper-cli.exe (or whisper-server.exe) and its DLLs in resources/whisper/.`,
      binaryPath,
      serverPath,
      modelPath,
    };
  }
  if (!fs.existsSync(modelPath)) {
    return {
      ok: false,
      reason: `Offline speech model not found at ${modelPath}. Place ggml-${model}.bin in resources/whisper/models/.`,
      binaryPath,
      serverPath,
      modelPath,
    };
  }
  return { ok: true, binaryPath, serverPath, modelPath };
}

function getFreeLoopbackPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

export type SpawnFn = typeof spawn;

export class WhisperTranscriber {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly spawnImpl: SpawnFn;
  private readonly resourceDir?: string;
  private serverProc: ChildProcess | null = null;
  private serverPort = 0;
  private serverModelPath = '';
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts: { spawnImpl?: SpawnFn; resourceDir?: string } = {}) {
    this.spawnImpl = opts.spawnImpl || spawn;
    this.resourceDir = opts.resourceDir;
  }

  transcribePcm(pcmInput: Uint8Array | Buffer, opts: TranscribeOptions = {}): Promise<string> {
    const job = this.queue.then(() => this.runSingle(pcmInput, opts));
    this.queue = job.then(() => undefined, () => undefined);
    return job;
  }

  shutdown(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.serverProc) {
      try {
        this.serverProc.kill('SIGTERM');
      } catch (err) {
        console.warn('[whisperService] Server kill warning:', err instanceof Error ? err.message : String(err));
      }
      this.serverProc = null;
      this.serverPort = 0;
      this.serverModelPath = '';
    }
  }

  private armIdleShutdown(): void {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.shutdown(), SERVER_IDLE_MS);
  }

  private async ensureServer(serverPath: string, modelPath: string): Promise<number | null> {
    if (!fs.existsSync(serverPath)) return null;
    if (this.serverProc && this.serverModelPath === modelPath && this.serverPort > 0) {
      this.armIdleShutdown();
      return this.serverPort;
    }
    this.shutdown();
    const port = await getFreeLoopbackPort();
    const proc = this.spawnImpl(serverPath, ['--host', '127.0.0.1', '--port', String(port), '-m', modelPath], {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'ignore'],
    });
    proc.on('exit', () => {
      if (this.serverProc === proc) {
        this.serverProc = null;
        this.serverPort = 0;
      }
    });
    this.serverProc = proc;
    this.serverPort = port;
    this.serverModelPath = modelPath;
    this.armIdleShutdown();

    // Brief wait for loopback HTTP listener readiness
    const deadline = Date.now() + 4000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/`);
        if (res.ok || res.status === 404) return port;
      } catch {
        // Server still binding; retry shortly
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    return port;
  }

  private async runSingle(pcmInput: Uint8Array | Buffer, opts: TranscribeOptions): Promise<string> {
    const pcmBuf = Buffer.isBuffer(pcmInput) ? pcmInput : Buffer.from(pcmInput);
    if (pcmBuf.byteLength === 0) {
      throw new Error('No audio data received for transcription.');
    }
    if (pcmBuf.byteLength > MAX_PCM_BYTES) {
      throw new Error(`Audio recording exceeds the ${MAX_AUDIO_SECONDS}-second limit.`);
    }
    if (!opts.skipEnergyCheck && isAudioTooQuiet(pcmBuf)) {
      throw new Error('Recording was too quiet or silent. Please speak closer to the microphone.');
    }

    const model: WhisperModelChoice =
      opts.model === 'large-v3-turbo' || opts.model === 'small' ? opts.model : 'base';
    const language: WhisperLanguageChoice =
      opts.language === 'hi' || opts.language === 'kn' || opts.language === 'auto' ? opts.language : 'en';
    const ready = checkWhisperReady(opts.resourceDir ?? this.resourceDir, model);
    if (!ready.ok || !ready.modelPath) {
      throw new Error(ready.reason || 'Offline voice model is not installed.');
    }

    const tempDir = resolveAsciiTempDir();
    const tempWav = path.join(tempDir, `lekhapro_voice_${crypto.randomUUID()}.wav`);
    const wavBuf = Buffer.concat([buildWavHeader(pcmBuf.byteLength), pcmBuf]);
    await fs.promises.writeFile(tempWav, wavBuf);

    const prompt = buildWhisperPrompt(opts.hintWords);
    const timeoutMs = computeAdaptiveTimeoutMs(pcmBuf.byteLength, opts.timeoutMs);

    try {
      let rawText = '';
      if (ready.serverPath && fs.existsSync(ready.serverPath) && this.spawnImpl === spawn) {
        try {
          const port = await this.ensureServer(ready.serverPath, ready.modelPath);
          if (port) {
            const form = new FormData();
            form.append('file', new Blob([wavBuf], { type: 'audio/wav' }), 'audio.wav');
            form.append('language', language);
            if (prompt) form.append('prompt', prompt);
            form.append('response_format', 'json');
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
              const resp = await fetch(`http://127.0.0.1:${port}/inference`, {
                method: 'POST',
                body: form,
                signal: controller.signal,
              });
              if (resp.ok) {
                const body = (await resp.json()) as { text?: string };
                rawText = String(body?.text || '');
              }
            } finally {
              clearTimeout(timer);
            }
          }
        } catch (srvErr) {
          console.warn('[whisperService] Local server fallback to CLI:', srvErr instanceof Error ? srvErr.message : String(srvErr));
        }
      }

      if (!rawText && ready.binaryPath) {
        const args = buildWhisperArgs({ modelPath: ready.modelPath, wavPath: tempWav, language, prompt });
        rawText = await this.execWhisperCli(ready.binaryPath, args, timeoutMs);
      }

      const checked = sanitizeWhisperTranscript(rawText);
      if (checked.rejected) {
        throw new Error(checked.reason || 'No valid speech command detected.');
      }
      return checked.text;
    } finally {
      // allow-silent: temp WAV may already be removed if spawn failed before write
      await fs.promises.unlink(tempWav).catch(() => {});
    }
  }

  private execWhisperCli(binaryPath: string, args: string[], timeoutMs: number): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const child = this.spawnImpl(binaryPath, args, {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          child.kill('SIGKILL');
        } catch (killErr) {
          console.warn('[whisperService] Process already exited on timeout:', killErr instanceof Error ? killErr.message : String(killErr));
        }
        reject(new Error(`Voice recognition timed out after ${Math.round(timeoutMs / 1000)} seconds. Please speak a shorter command.`));
      }, timeoutMs);

      child.stdout?.on('data', (chunk: Buffer | string) => { stdout += chunk.toString(); });
      child.stderr?.on('data', (chunk: Buffer | string) => { stderr += chunk.toString(); });

      child.on('error', (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Could not start offline speech engine: ${err.message}`));
      });

      child.on('close', (code: number | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (code !== 0) {
          const detail = stderr.trim().split(/\r?\n/).slice(-2).join(' ');
          reject(new Error(`Speech recognition failed (exit ${code})${detail ? ': ' + detail : '.'}`));
          return;
        }
        resolve(stdout);
      });
    });
  }
}

const sharedTranscriber = new WhisperTranscriber();

export function transcribePcm(pcmInput: Uint8Array | Buffer, opts?: TranscribeOptions): Promise<string> {
  return sharedTranscriber.transcribePcm(pcmInput, opts);
}

export function shutdownWhisperServer(): void {
  sharedTranscriber.shutdown();
}
