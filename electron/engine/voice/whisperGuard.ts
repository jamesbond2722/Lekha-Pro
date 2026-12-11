/**
 * Prevents Whisper hallucinations on silence/background noise from ever reaching
 * the accounting command parser.
 */

export const MIN_SPEECH_RMS = 0.008;

const HALLUCINATION_BLOCKLIST = new Set([
  'thank you',
  'thanks',
  'thanks for watching',
  'thank you for watching',
  'thank you very much',
  'you',
  'bye',
  'bye bye',
  'goodbye',
  'subtitles by',
  'subscribe',
  'please subscribe',
  'like and subscribe',
  'music',
  'applause',
  'silence',
  'blank audio',
]);

const ALLOWED_SINGLE_WORDS = new Set([
  'cancel', 'stop', 'rad', 'yes', 'haan', 'ha', 'confirm', 'ok', 'okay', 'theek',
]);

/** Computes normalized RMS loudness (0..1) of 16-bit signed little-endian PCM bytes. */
export function computePcmRms(pcmBuf: Buffer): number {
  const sampleCount = Math.floor(pcmBuf.byteLength / 2);
  if (sampleCount === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const sample = pcmBuf.readInt16LE(i * 2) / 32768;
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / sampleCount);
}

export function isAudioTooQuiet(pcmBuf: Buffer, minRms = MIN_SPEECH_RMS): boolean {
  return computePcmRms(pcmBuf) < minRms;
}

/**
 * Strips bracketed tags like [BLANK_AUDIO] / (music), checks against known
 * Whisper hallucination fillers, and rejects stray single-word noise.
 */
export function sanitizeWhisperTranscript(rawText: string): {
  text: string;
  rejected: boolean;
  reason?: string;
} {
  const cleaned = String(rawText || '')
    .replace(/\[.*?\]/g, ' ')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { text: '', rejected: true, reason: 'No speech detected in the recording.' };
  }

  // eslint-disable-next-line no-misleading-character-class
  const norm = cleaned.toLowerCase().replace(/[^a-z0-9\u0900-\u097f\s]/g, '').replace(/\s+/g, ' ').trim();
  if (!norm || HALLUCINATION_BLOCKLIST.has(norm)) {
    return {
      text: '',
      rejected: true,
      reason: 'Ignored background noise or silence. Please speak your command clearly.',
    };
  }

  const words = norm.split(' ').filter(Boolean);
  if (words.length < 2 && !ALLOWED_SINGLE_WORDS.has(words[0])) {
    return {
      text: '',
      rejected: true,
      reason: `Heard only "${cleaned}". Please speak a full command.`,
    };
  }

  return { text: cleaned, rejected: false };
}
