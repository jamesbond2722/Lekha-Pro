// Pure audio helpers for the microphone (no browser, no React).
// Updated in Phase 7A (VO1): MAX_RECORD_MS raised to 120,000 ms (2 minutes) with end-window countdown helper.

export const TARGET_RATE = 16000;
export const SPEECH_LEVEL = 0.015; // RMS above this counts as speech
export const SILENCE_STOP_MS = 1500;
export const NO_SPEECH_STOP_MS = 6000;
export const MAX_RECORD_MS = 120000; // 2 minutes (120,000 ms)
export const COUNTDOWN_WARNING_MS = 15000; // Show countdown only in final 15 seconds

export function concatFloat32(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Mono samples at `inputRate` -> mono samples at 16000 Hz (averaging when shrinking, straight line when growing). */
export function resampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (!Number.isFinite(inputRate) || inputRate <= 0) throw new Error('The sample rate must be a positive number.');
  if (input.length === 0) return new Float32Array(0);
  if (inputRate === TARGET_RATE) return Float32Array.from(input);
  const ratio = inputRate / TARGET_RATE;
  const outLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLen);
  if (ratio > 1) {
    for (let i = 0; i < outLen; i++) {
      const start = i * ratio;
      const end = Math.min(input.length, (i + 1) * ratio);
      const from = Math.floor(start);
      const to = Math.max(from + 1, Math.ceil(end));
      let sum = 0;
      for (let j = from; j < to && j < input.length; j++) sum += input[j];
      out[i] = sum / (Math.min(to, input.length) - from);
    }
  } else {
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const a = Math.floor(pos);
      const b = Math.min(input.length - 1, a + 1);
      const frac = pos - a;
      out[i] = input[a] * (1 - frac) + input[b] * frac;
    }
  }
  return out;
}

/** Float samples (-1..1) -> 16-bit whole numbers. Values outside -1..1 are clipped. */
export function floatToInt16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, Number.isFinite(input[i]) ? input[i] : 0));
    out[i] = s < 0 ? Math.round(s * 32768) : Math.round(s * 32767);
  }
  return out;
}

export function int16ToFloat32(input: Int16Array): Float32Array {
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = input[i] < 0 ? input[i] / 32768 : input[i] / 32767;
  return out;
}

export function rms(chunk: Float32Array): number {
  if (chunk.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < chunk.length; i++) sum += chunk[i] * chunk[i];
  return Math.sqrt(sum / chunk.length);
}

/** Loudness for the level meter, 0..1. */
export function levelFromRms(value: number): number {
  return Math.max(0, Math.min(1, value * 5));
}

export function secondsOf(sampleCount: number, rate = TARGET_RATE): number {
  return Math.round((sampleCount / rate) * 10) / 10;
}

/** Returns remaining seconds only during the final 15s of the 2-minute window; otherwise null. */
export function getRemainingCountdownSeconds(elapsedMs: number, maxMs = MAX_RECORD_MS): number | null {
  const remaining = maxMs - elapsedMs;
  if (remaining > COUNTDOWN_WARNING_MS || remaining <= 0) return null;
  return Math.ceil(remaining / 1000);
}

export type VadDecision = 'continue' | 'stop-silence' | 'stop-no-speech';

export function createSilenceDetector(opts: { speechLevel?: number; silenceMs?: number; noSpeechMs?: number } = {}) {
  const speechLevel = opts.speechLevel ?? SPEECH_LEVEL;
  const silenceMs = opts.silenceMs ?? SILENCE_STOP_MS;
  const noSpeechMs = opts.noSpeechMs ?? NO_SPEECH_STOP_MS;
  let heardSpeech = false;
  let quietMs = 0;
  let totalMs = 0;
  return {
    feed(level: number, chunkMs: number): VadDecision {
      totalMs += chunkMs;
      if (level >= speechLevel) {
        heardSpeech = true;
        quietMs = 0;
        return 'continue';
      }
      quietMs += chunkMs;
      if (heardSpeech) return quietMs >= silenceMs ? 'stop-silence' : 'continue';
      return totalMs >= noSpeechMs ? 'stop-no-speech' : 'continue';
    },
    heardSpeech: () => heardSpeech,
  };
}
