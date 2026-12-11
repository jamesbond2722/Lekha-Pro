import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import {
  buildWavHeader,
  buildWhisperArgs,
  buildWhisperPrompt,
  WhisperTranscriber,
} from '../../electron/engine/voice/whisperService';

describe('whisperService', () => {
  it('builds a valid 44-byte 16kHz mono 16-bit WAV header', () => {
    const hdr = buildWavHeader(3200);
    expect(hdr.byteLength).toBe(44);
    expect(hdr.toString('ascii', 0, 4)).toBe('RIFF');
    expect(hdr.readUInt32LE(4)).toBe(3236);
    expect(hdr.toString('ascii', 8, 12)).toBe('WAVE');
    expect(hdr.readUInt16LE(22)).toBe(1);
    expect(hdr.readUInt32LE(24)).toBe(16000);
    expect(hdr.readUInt32LE(40)).toBe(3200);
  });

  it('sanitizes prompt hints and caps to 60 ledger names without shell characters', () => {
    const hints = Array.from({ length: 80 }, (_, i) => `Party_${i}; rm -rf`);
    const prompt = buildWhisperPrompt(hints);
    expect(prompt).not.toContain(';');
    expect(prompt).toContain('Party_0');
    expect(prompt).not.toContain('Party_65');
    expect(prompt).toContain('rupees');
  });

  it('builds a safe argument array without shell interpolation', () => {
    const args = buildWhisperArgs({
      modelPath: 'C:\\App\\models\\ggml-base.bin',
      wavPath: 'C:\\Temp\\test.wav',
      language: 'hi',
      prompt: 'Sample Customer A, rupees',
    });
    expect(args).toEqual([
      '-m', 'C:\\App\\models\\ggml-base.bin',
      '-f', 'C:\\Temp\\test.wav',
      '-l', 'hi',
      '-nt',
      '-np',
      '--prompt', 'Sample Customer A, rupees',
    ]);
  });

  it('serializes concurrent transcriptions one at a time', async () => {
    let active = 0;
    let maxConcurrent = 0;
    const fakeSpawn: any = vi.fn(() => {
      active++;
      maxConcurrent = Math.max(maxConcurrent, active);
      const proc: any = new EventEmitter();
      proc.stdout = new EventEmitter();
      proc.stderr = new EventEmitter();
      proc.kill = vi.fn();
      setTimeout(() => {
        proc.stdout.emit('data', 'received five thousand from Sample Customer A in cash');
        active--;
        proc.emit('close', 0);
      }, 15);
      return proc;
    });

    // Stub fs.existsSync so checkWhisperReady succeeds without binary on Linux CI
    const fsMod = await import('fs');
    const spy = vi.spyOn(fsMod, 'existsSync').mockReturnValue(true);
    try {
      const transcriber = new WhisperTranscriber({ spawnImpl: fakeSpawn, resourceDir: '/tmp/whisper' });
      const pcm = new Uint8Array(3200);
      const [a, b] = await Promise.all([
        transcriber.transcribePcm(pcm),
        transcriber.transcribePcm(pcm),
      ]);
      expect(a).toBe('received five thousand from Sample Customer A in cash');
      expect(b).toBe('received five thousand from Sample Customer A in cash');
      expect(maxConcurrent).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });
});
