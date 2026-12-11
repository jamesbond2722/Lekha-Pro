import React, { useEffect, useRef } from 'react';
import { Mic, Square } from 'lucide-react';
import type { MicCapture } from './useMicCapture';

const WAVE_BAR_WEIGHTS = [0.35, 0.55, 0.8, 1.0, 0.75, 0.95, 0.65, 0.9, 0.7, 0.5, 0.6, 0.35];
const SILENCE_THRESHOLD = 0.03;
const AUTO_STOP_SILENCE_MS = 1400;

export const MicControls: React.FC<{ mic: MicCapture }> = ({ mic }) => {
  const listening = mic.phase === 'listening';
  const pct = Math.round(mic.level * 100);
  const heardSpeechRef = useRef(false);
  const silenceStartRef = useRef<number | null>(null);

  // Auto-stop silence detection (VAD): stops cleanly ~1.4s after user finishes speaking
  useEffect(() => {
    if (!listening) {
      heardSpeechRef.current = false;
      silenceStartRef.current = null;
      return;
    }
    if (mic.level >= SILENCE_THRESHOLD) {
      heardSpeechRef.current = true;
      silenceStartRef.current = null;
      return;
    }
    if (!heardSpeechRef.current) return;
    if (silenceStartRef.current === null) {
      silenceStartRef.current = Date.now();
      return;
    }
    if (Date.now() - silenceStartRef.current >= AUTO_STOP_SILENCE_MS) {
      heardSpeechRef.current = false;
      silenceStartRef.current = null;
      mic.toggle();
    }
  }, [listening, mic.level, mic]);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          tabIndex={-1}
          disabled={mic.phase === 'starting'}
          onClick={mic.toggle}
          title="Speak or Stop (Alt+M) — auto-stops after silence"
          className={`px-3 py-2 rounded border text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 ${
            listening
              ? 'bg-danger/10 border-danger text-danger'
              : 'bg-surface-subtle border-line text-fg hover:border-accent'
          }`}
        >
          {listening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-accent" />}
          <span>{listening ? 'Stop (Alt+M)' : 'Speak (Alt+M)'}</span>
        </button>

        {/* Live 12-Bar Audio Waveform */}
        <div
          role="progressbar"
          aria-label="Microphone level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-7 px-2 rounded bg-surface-subtle border border-line inline-flex items-center gap-0.5"
        >
          {WAVE_BAR_WEIGHTS.map((w, idx) => {
            const barPct = listening ? Math.max(15, Math.min(100, Math.round(pct * w * 1.4))) : 15;
            return (
              <span
                key={idx}
                className={`w-1 rounded-full transition-all duration-75 ${
                  listening ? 'bg-accent' : 'bg-line-strong'
                }`}
                style={{ height: `${barPct}%` }}
              />
            );
          })}
        </div>

        <select
          aria-label="Microphone"
          value={mic.deviceId}
          disabled={listening || mic.phase === 'starting'}
          onChange={(e) => void mic.selectDevice(e.target.value)}
          className="max-w-[14rem] rounded border border-line bg-app px-2 py-1.5 text-xs text-fg"
        >
          <option value="">Default microphone</option>
          {mic.devices.map((d) => (
            <option key={d.id} value={d.id}>{d.label}</option>
          ))}
        </select>

        {mic.phase === 'starting' && <span role="status" className="text-xs text-fg-muted">Opening mic…</span>}
        {listening && (
          <span role="status" className="text-xs text-accent font-medium">
            Listening… ({mic.secondsLeft}s · auto-stops on pause)
          </span>
        )}
        {mic.phase === 'recorded' && mic.recorded && (
          <span role="status" className="text-xs text-fg">Recorded {mic.recorded.seconds.toFixed(1)}s</span>
        )}
      </div>
      {mic.error && <div role="alert" className="px-3 py-2 rounded text-xs text-danger bg-danger/10">{mic.error}</div>}
      {mic.notice && <div role="status" className="px-3 py-2 rounded text-xs text-warning bg-warning/10">{mic.notice}</div>}
    </div>
  );
};
