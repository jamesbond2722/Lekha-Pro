import { describe, expect, it } from 'vitest';
import {
  concatFloat32, createSilenceDetector, floatToInt16, int16ToFloat32, levelFromRms, resampleTo16k, rms, secondsOf,
} from '../../src/components/voice/audioMath';

const sine = (n: number, rate: number, hz: number) => Float32Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));

describe('resampleTo16k', () => {
  it('48000 Hz -> 16000 Hz gives one third of the samples', () => {
    expect(resampleTo16k(new Float32Array(48000), 48000).length).toBe(16000);
  });
  it('44100 Hz one second gives 16000 samples', () => {
    expect(resampleTo16k(new Float32Array(44100), 44100).length).toBe(16000);
  });
  it('keeps a steady level steady', () => {
    const out = resampleTo16k(new Float32Array(4800).fill(0.5), 48000);
    expect(out.every((v) => Math.abs(v - 0.5) < 1e-6)).toBe(true);
  });
  it('averages down (3 samples -> 1)', () => {
    const out = resampleTo16k(Float32Array.from([0.3, 0.6, 0.9, 0.3, 0.6, 0.9]), 48000);
    expect(out.length).toBe(2);
    expect(Math.abs(out[0] - 0.6) < 1e-6).toBe(true);
  });
  it('8000 Hz -> 16000 Hz doubles and fills in between', () => {
    const out = resampleTo16k(Float32Array.from([0, 1, 0, 1]), 8000);
    expect(out.length).toBe(8);
    expect(Math.abs(out[1] - 0.5) < 1e-6).toBe(true);
  });
  it('16000 Hz is copied as it is', () => {
    const src = Float32Array.from([0.1, -0.2, 0.3]);
    const out = resampleTo16k(src, 16000);
    expect(Array.from(out)).toEqual(Array.from(src));
    expect(out === src).toBe(false);
  });
  it('empty in, empty out; bad rate is an error', () => {
    expect(resampleTo16k(new Float32Array(0), 48000).length).toBe(0);
    expect(() => resampleTo16k(new Float32Array(10), 0)).toThrow();
  });
  it('keeps the shape of a 440 Hz tone', () => {
    const out = resampleTo16k(sine(48000, 48000, 440), 48000);
    expect(Math.abs(rms(out) - Math.SQRT1_2) < 0.02).toBe(true);
  });
});

describe('floatToInt16 / int16ToFloat32', () => {
  it('maps the ends and the middle', () => {
    expect(Array.from(floatToInt16(Float32Array.from([-1, 0, 1])))).toEqual([-32768, 0, 32767]);
  });
  it('clips values outside -1..1 and treats bad numbers as 0', () => {
    expect(Array.from(floatToInt16(Float32Array.from([2, -3, NaN])))).toEqual([32767, -32768, 0]);
  });
  it('rounds to the nearest whole number', () => {
    expect(Array.from(floatToInt16(Float32Array.from([0.5])))).toEqual([16384]);
  });
  it('goes back and forth within one step', () => {
    const back = int16ToFloat32(floatToInt16(Float32Array.from([0.25, -0.25, 0.9])));
    expect(Math.abs(back[0] - 0.25) < 0.001 && Math.abs(back[1] + 0.25) < 0.001 && Math.abs(back[2] - 0.9) < 0.001).toBe(true);
  });
});

describe('small helpers', () => {
  it('concatFloat32 joins in order', () => {
    expect(Array.from(concatFloat32([Float32Array.from([1, 2]), Float32Array.from([3])]))).toEqual([1, 2, 3]);
  });
  it('rms and level', () => {
    expect(rms(new Float32Array(0))).toBe(0);
    expect(rms(new Float32Array(4).fill(0.5))).toBe(0.5);
    expect(levelFromRms(0.1)).toBe(0.5);
    expect(levelFromRms(5)).toBe(1);
    expect(levelFromRms(-1)).toBe(0);
  });
  it('secondsOf rounds to one decimal', () => {
    expect(secondsOf(51200)).toBe(3.2);
    expect(secondsOf(0)).toBe(0);
  });
});

describe('createSilenceDetector', () => {
  it('does not stop while the person is talking', () => {
    const v = createSilenceDetector();
    for (let i = 0; i < 100; i++) expect(v.feed(0.1, 100)).toBe('continue');
  });
  it('stops after 1.5 s of quiet that follows speech', () => {
    const v = createSilenceDetector();
    v.feed(0.1, 100);
    for (let i = 0; i < 14; i++) expect(v.feed(0.001, 100)).toBe('continue');
    expect(v.feed(0.001, 100)).toBe('stop-silence');
  });
  it('speech in the middle of a pause restarts the count', () => {
    const v = createSilenceDetector();
    v.feed(0.1, 100);
    for (let i = 0; i < 10; i++) v.feed(0.001, 100);
    v.feed(0.1, 100);
    for (let i = 0; i < 14; i++) expect(v.feed(0.001, 100)).toBe('continue');
    expect(v.feed(0.001, 100)).toBe('stop-silence');
  });
  it('does not stop at 1.5 s if nothing has been said yet', () => {
    const v = createSilenceDetector();
    for (let i = 0; i < 20; i++) expect(v.feed(0, 100)).toBe('continue');
    expect(v.heardSpeech()).toBe(false);
  });
  it('gives up when nothing is heard for 6 s', () => {
    const v = createSilenceDetector();
    for (let i = 0; i < 59; i++) v.feed(0, 100);
    expect(v.feed(0, 100)).toBe('stop-no-speech');
  });
});
