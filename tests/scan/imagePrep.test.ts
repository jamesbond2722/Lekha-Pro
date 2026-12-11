import { describe, it, expect } from 'vitest';
import {
  applyThreshold, computeScaledSize, grayscale, grayToRgba, otsuThreshold, pngSize, stretchContrast,
} from '../../src/components/scan/imagePrep';

describe('imagePrep helpers', () => {
  it('grayscale turns RGBA into whole-number grey values', () => {
    const g = grayscale([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255]);
    expect(Array.from(g)).toEqual([255, 0, 76, 150]);
  });
  it('otsuThreshold splits dark ink from light paper', () => {
    const t = otsuThreshold(Uint8Array.from([10, 10, 12, 10, 200, 205, 200, 210]));
    expect(t).toBeGreaterThanOrEqual(12);
    expect(t).toBeLessThan(200);
  });
  it('otsuThreshold copes with an empty or one-colour image', () => {
    expect(otsuThreshold(new Uint8Array(0))).toBe(128);
    expect(otsuThreshold(Uint8Array.from([90, 90, 90]))).toBe(128);
  });
  it('applyThreshold gives only 0 or 255', () => {
    expect(Array.from(applyThreshold(Uint8Array.from([5, 100, 101, 250]), 100))).toEqual([0, 0, 255, 255]);
  });
  it('stretchContrast spreads a dull image to the full range', () => {
    const dull = new Uint8Array(200).map((_, i) => (i < 100 ? 100 : 140));
    const out = stretchContrast(dull);
    expect(Math.min(...out)).toBe(0);
    expect(Math.max(...out)).toBe(255);
  });
  it('stretchContrast leaves a flat image alone', () => {
    expect(Array.from(stretchContrast(Uint8Array.from([7, 7, 7])))).toEqual([7, 7, 7]);
  });
  it('computeScaledSize shrinks big pictures only', () => {
    expect(computeScaledSize(4000, 3000)).toEqual({ width: 3000, height: 2250 });
    expect(computeScaledSize(3000, 6000)).toEqual({ width: 1500, height: 3000 });
    expect(computeScaledSize(1200, 800)).toEqual({ width: 1200, height: 800 });
  });
  it('grayToRgba makes opaque grey pixels', () => {
    expect(Array.from(grayToRgba(Uint8Array.from([0, 255])))).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
  it('pngSize reads the header and refuses other bytes', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0x04, 0xb0, 0, 0, 0x03, 0x20]);
    expect(pngSize(png)).toEqual({ width: 1200, height: 800 });
    expect(pngSize(Uint8Array.from([1, 2, 3]))).toBeNull();
  });
});
