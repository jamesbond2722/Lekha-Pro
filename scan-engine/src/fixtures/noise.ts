// src/fixtures/noise.ts
// Realistic damage for fake bills. Every function takes a document, a seed and a strength (0 to 1), and returns a NEW document.
// The input document and the bill's truth are never changed. Same arguments give the same result.
//   ocrConfuse dropWords lowConfidence mergeWords splitWords swapCommaPeriod dropDecimalPoint handwritingLike   (noiseText.ts)
//   jitter skew rotate90or180                                                                                  (noiseGeo.ts)
//   stampOverlay watermark phoneNumbersAndPins                                                                 (noiseExtra.ts)
import type { OcrDocument } from '../core/types.ts';
import { dropDecimalPoint, dropWords, handwritingLike, lowConfidence, mergeWords, ocrConfuse, splitWords, swapCommaPeriod } from './noiseText.ts';
import type { DropOptions, SwapOptions } from './noiseText.ts';
import { jitter, rotate90or180, skew } from './noiseGeo.ts';
import { phoneNumbersAndPins, stampOverlay, watermark } from './noiseExtra.ts';
import type { StampOptions, WatermarkOptions } from './noiseExtra.ts';
import { cloneDoc } from './noiseUtil.ts';

export * from './noiseText.ts';
export * from './noiseGeo.ts';
export * from './noiseExtra.ts';
export { cloneDoc } from './noiseUtil.ts';

export type NoiseOp = 'ocrConfuse' | 'dropWords' | 'lowConfidence' | 'mergeWords' | 'splitWords' | 'swapCommaPeriod' | 'dropDecimalPoint' | 'handwritingLike'
  | 'jitter' | 'stampOverlay' | 'watermark' | 'phoneNumbersAndPins';
export type NoiseStep =
  | { op: NoiseOp; strength: number; drop?: DropOptions; swap?: SwapOptions; stamp?: StampOptions; mark?: WatermarkOptions }
  | { op: 'skew'; angleDeg: number }
  | { op: 'rotate'; degrees: 90 | 180 | 270 };

/** Runs the steps in order. Each step gets its own seed taken from the seed given here and the step number. */
export function applyNoise(doc: OcrDocument, steps: readonly NoiseStep[], seed: number): OcrDocument {
  let cur = cloneDoc(doc);
  steps.forEach((st, i) => {
    const sd = (seed + (i + 1) * 7919) >>> 0;
    switch (st.op) {
      case 'skew': cur = skew(cur, st.angleDeg, sd); break;
      case 'rotate': cur = rotate90or180(cur, st.degrees); break;
      case 'ocrConfuse': cur = ocrConfuse(cur, sd, st.strength); break;
      case 'dropWords': cur = dropWords(cur, sd, st.strength, st.drop); break;
      case 'lowConfidence': cur = lowConfidence(cur, sd, st.strength); break;
      case 'mergeWords': cur = mergeWords(cur, sd, st.strength); break;
      case 'splitWords': cur = splitWords(cur, sd, st.strength); break;
      case 'swapCommaPeriod': cur = swapCommaPeriod(cur, sd, st.strength, st.swap); break;
      case 'dropDecimalPoint': cur = dropDecimalPoint(cur, sd, st.strength); break;
      case 'handwritingLike': cur = handwritingLike(cur, sd, st.strength); break;
      case 'jitter': cur = jitter(cur, sd, st.strength); break;
      case 'stampOverlay': cur = stampOverlay(cur, sd, st.strength, st.stamp); break;
      case 'watermark': cur = watermark(cur, sd, st.strength, st.mark); break;
      case 'phoneNumbersAndPins': cur = phoneNumbersAndPins(cur, sd, st.strength); break;
    }
  });
  return cur;
}
