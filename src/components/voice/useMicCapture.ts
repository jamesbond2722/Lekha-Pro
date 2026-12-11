import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_RECORD_MS } from './audioMath';
import { micErrorMessage } from './micErrors';
import { loadMicChoice, saveMicChoice } from './micPrefs';
import {
  listMics, playRecording, startMicRecording,
  type MicDevice, type MicRecorder, type RecordingResult,
} from './micRecorder';

export type MicPhase = 'idle' | 'starting' | 'listening' | 'recorded' | 'error';

const NOTHING_HEARD = 'I did not hear anything. Check that the right microphone is chosen and try again.';

export function useMicCapture() {
  const [phase, setPhase] = useState<MicPhase>('idle');
  const [level, setLevel] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [devices, setDevices] = useState<MicDevice[]>([]);
  const [deviceId, setDeviceId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recorded, setRecorded] = useState<RecordingResult | null>(null);
  const [playing, setPlaying] = useState(false);
  const recorderRef = useRef<MicRecorder | null>(null);
  const stopPlayRef = useRef<(() => void) | null>(null);
  const runRef = useRef(0);
  const deviceIdRef = useRef('');
  deviceIdRef.current = deviceId;

  const refreshDevices = useCallback(async () => {
    try {
      setDevices(await listMics());
    } catch (e) {
      setNotice(`Could not list microphones. ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  const stopPlayback = useCallback(() => {
    stopPlayRef.current?.();
    stopPlayRef.current = null;
    setPlaying(false);
  }, []);

  const cancel = useCallback(() => {
    runRef.current++;
    recorderRef.current?.cancel();
    recorderRef.current = null;
    stopPlayback();
    setLevel(0);
    setElapsedMs(0);
    setRecorded(null);
    setError('');
    setPhase('idle');
  }, [stopPlayback]);

  const start = useCallback(async () => {
    if (recorderRef.current || phase === 'starting') return;
    stopPlayback();
    const myRun = ++runRef.current;
    setError('');
    setRecorded(null);
    setElapsedMs(0);
    setLevel(0);
    setPhase('starting');
    try {
      const rec = await startMicRecording(deviceIdRef.current, {
        onLevel: (l) => { if (myRun === runRef.current) setLevel(l); },
        onTick: (ms) => { if (myRun === runRef.current) setElapsedMs(ms); },
        onFinish: (result) => {
          if (myRun !== runRef.current) return;
          recorderRef.current = null;
          setLevel(0);
          if (result.reason === 'no-speech' || result.pcm.length === 0) {
            setError(NOTHING_HEARD);
            setPhase('error');
          } else {
            setRecorded(result);
            setPhase('recorded');
          }
        },
        onError: (message) => {
          if (myRun !== runRef.current) return;
          recorderRef.current = null;
          setLevel(0);
          setError(message);
          setPhase('error');
        },
      });
      if (myRun !== runRef.current) { rec.cancel(); return; } // cancelled while the microphone was opening
      recorderRef.current = rec;
      setPhase('listening');
      void refreshDevices(); // names appear once permission is given
    } catch (e) {
      if (myRun !== runRef.current) return;
      setError(micErrorMessage(e));
      setPhase('error');
    }
  }, [phase, refreshDevices, stopPlayback]);

  const stop = useCallback(() => { recorderRef.current?.stop(); }, []);
  const toggle = useCallback(() => { if (recorderRef.current) stop(); else void start(); }, [start, stop]);

  const selectDevice = useCallback(async (id: string) => {
    setDeviceId(id);
    setNotice('');
    try {
      await saveMicChoice(id);
    } catch (e) {
      setNotice(`Your microphone choice could not be remembered. ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  const play = useCallback(() => {
    if (!recorded) return;
    stopPlayback();
    setPlaying(true);
    stopPlayRef.current = playRecording(
      recorded.pcm,
      () => { stopPlayRef.current = null; setPlaying(false); },
      (message) => { setError(message); setPhase('error'); }
    );
  }, [recorded, stopPlayback]);

  useEffect(() => {
    void refreshDevices();
    loadMicChoice()
      .then((id) => { if (id) setDeviceId(id); })
      .catch((e: unknown) => setNotice(`Could not load your saved microphone choice. ${e instanceof Error ? e.message : String(e)}`));
    const md = navigator.mediaDevices;
    md?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      md?.removeEventListener?.('devicechange', refreshDevices);
      runRef.current++;
      recorderRef.current?.cancel(); // mic light off when the screen closes
      recorderRef.current = null;
      stopPlayRef.current?.();
    };
  }, [refreshDevices]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Escape' && recorderRef.current) {
        e.preventDefault();
        cancel();
      }
    };
    // eslint-disable-next-line no-restricted-syntax
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [toggle, cancel]);

  const secondsLeft = Math.max(0, Math.ceil((MAX_RECORD_MS - elapsedMs) / 1000));
  return {
    phase, level, secondsLeft, devices, deviceId, error, notice, recorded, playing,
    toggle, stop, cancel, selectDevice, play, stopPlayback,
  };
}
export type MicCapture = ReturnType<typeof useMicCapture>;
