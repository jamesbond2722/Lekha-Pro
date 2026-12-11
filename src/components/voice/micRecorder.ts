// Microphone capture in the browser part of Electron. Audio stays in memory only.
import {
  MAX_RECORD_MS, TARGET_RATE, concatFloat32, createSilenceDetector, floatToInt16, int16ToFloat32,
  levelFromRms, resampleTo16k, rms, secondsOf,
} from './audioMath';

export interface MicDevice { id: string; label: string }
export type StopReason = 'manual' | 'silence' | 'no-speech' | 'limit';
export interface RecordingResult { pcm: Int16Array; seconds: number; reason: StopReason }
export interface RecorderCallbacks {
  onLevel: (level: number) => void;
  onTick: (elapsedMs: number) => void;
  onFinish: (result: RecordingResult) => void;
  onError: (message: string) => void;
}
export interface MicRecorder { stop: () => void; cancel: () => void }

const WORKLET_NAME = 'lekha-capture';
const WORKLET_CODE = `class LekhaCapture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) {
      for (let i = 0; i < ch.length; i++) {
        this.buf[this.n++] = ch[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('${WORKLET_NAME}', LekhaCapture);`;

type AudioCtor = new () => AudioContext;
function audioContextCtor(): AudioCtor {
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = w.AudioContext || w.webkitAudioContext;
  if (!Ctor) throw new Error('This window cannot use audio.');
  return Ctor;
}

export async function listMics(): Promise<MicDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) throw new Error('This window cannot list microphones.');
  const all = await navigator.mediaDevices.enumerateDevices();
  return all
    .filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications')
    .map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
}

async function openStream(deviceId: string): Promise<MediaStream> {
  const base = { channelCount: 1, echoCancellation: true, noiseSuppression: true };
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This window cannot use the microphone.');
  if (!deviceId) return navigator.mediaDevices.getUserMedia({ audio: base });
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: { exact: deviceId } } });
  } catch (e) {
    // The remembered microphone is unplugged: use the default one instead of failing.
    if ((e as { name?: string })?.name === 'OverconstrainedError') {
      return navigator.mediaDevices.getUserMedia({ audio: base });
    }
    throw e;
  }
}

export async function startMicRecording(deviceId: string, cb: RecorderCallbacks): Promise<MicRecorder> {
  const stream = await openStream(deviceId);
  let ctx: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let node: AudioNode | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let finished = false;
  const chunks: Float32Array[] = [];
  const vad = createSilenceDetector();
  const t0 = Date.now();

  const cleanup = () => {
    finished = true;
    if (timer) clearInterval(timer);
    try {
      if (node) { node.disconnect(); if ('onaudioprocess' in node) (node as ScriptProcessorNode).onaudioprocess = null; }
      source?.disconnect();
    } catch (e) {
      console.warn('Microphone clean-up:', e);
    }
    stream.getTracks().forEach((t) => t.stop()); // mic light off
    if (ctx && ctx.state !== 'closed') void ctx.close().catch((e) => console.warn('Audio close:', e));
  };

  const finish = (reason: StopReason) => {
    if (finished) return;
    const rate = ctx ? ctx.sampleRate : TARGET_RATE;
    cleanup();
    try {
      const pcm = floatToInt16(resampleTo16k(concatFloat32(chunks), rate));
      cb.onFinish({ pcm, seconds: secondsOf(pcm.length), reason });
    } catch (e) {
      cb.onError(`The recording could not be processed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const onChunk = (data: Float32Array) => {
    if (finished || !ctx) return;
    chunks.push(data);
    const level = rms(data);
    cb.onLevel(levelFromRms(level));
    const decision = vad.feed(level, (data.length / ctx.sampleRate) * 1000);
    if (decision === 'stop-silence') finish('silence');
    else if (decision === 'stop-no-speech') finish('no-speech');
  };

  try {
    ctx = new (audioContextCtor())();
    await ctx.resume();
    source = ctx.createMediaStreamSource(stream);
    try {
      const url = URL.createObjectURL(new Blob([WORKLET_CODE], { type: 'application/javascript' }));
      try {
        await ctx.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const worklet = new AudioWorkletNode(ctx, WORKLET_NAME, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      worklet.port.onmessage = (ev: MessageEvent<Float32Array>) => onChunk(ev.data);
      source.connect(worklet);
      worklet.connect(ctx.destination); // it writes silence, so nothing is heard
      node = worklet;
    } catch (e) {
      console.warn('AudioWorklet not available, using the older method:', e);
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      sp.onaudioprocess = (ev) => onChunk(Float32Array.from(ev.inputBuffer.getChannelData(0)));
      source.connect(sp);
      sp.connect(ctx.destination);
      node = sp;
    }
  } catch (e) {
    cleanup();
    throw e;
  }

  timer = setInterval(() => {
    const elapsed = Date.now() - t0;
    cb.onTick(elapsed);
    if (elapsed >= MAX_RECORD_MS) finish('limit');
  }, 100);

  return { stop: () => finish('manual'), cancel: () => { if (!finished) cleanup(); } };
}

/** Plays the recording once through the speakers. Returns a function that stops it. */
export function playRecording(pcm: Int16Array, onEnd: () => void, onError: (message: string) => void): () => void {
  const ctx = new (audioContextCtor())();
  const buffer = ctx.createBuffer(1, Math.max(1, pcm.length), TARGET_RATE);
  buffer.getChannelData(0).set(int16ToFloat32(pcm));
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  let ended = false;
  const done = () => {
    if (ended) return;
    ended = true;
    void ctx.close().catch((e) => console.warn('Audio close:', e));
    onEnd();
  };
  src.onended = done;
  void ctx.resume().then(() => src.start()).catch((e) => {
    onError(`Playback did not start: ${e instanceof Error ? e.message : String(e)}`);
    done();
  });
  return () => { try { src.stop(); } catch (e) { console.warn('Playback stop:', e); } done(); };
}
