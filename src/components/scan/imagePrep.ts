// Gets a photo ready for OCR: right way up, not huge, grey, high contrast, black and white.
// The pure helpers (no browser needed) are tested on tiny pixel lists.

export const MAX_SIDE_PX = 3000;

export interface PreparedImage { png: Uint8Array; width: number; height: number }

/** Shrinks (never enlarges) so the longest side is at most maxSide. */
export function computeScaledSize(width: number, height: number, maxSide = MAX_SIDE_PX): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide || longest <= 0) return { width, height };
  const k = maxSide / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** RGBA pixels -> one grey value (0..255) per pixel. Whole numbers only. */
export function grayscale(rgba: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(Math.floor(rgba.length / 4));
  for (let i = 0; i < out.length; i++) {
    const p = i * 4;
    out[i] = Math.round((299 * rgba[p] + 587 * rgba[p + 1] + 114 * rgba[p + 2]) / 1000);
  }
  return out;
}

/** Stretches the grey values so the darkest 1% becomes 0 and the lightest 1% becomes 255. */
export function stretchContrast(gray: Uint8Array): Uint8Array {
  const hist = new Array<number>(256).fill(0);
  for (const g of gray) hist[g]++;
  const clip = Math.floor(gray.length * 0.01);
  let lo = 0;
  let acc = 0;
  while (lo < 255 && acc + hist[lo] <= clip) { acc += hist[lo]; lo++; }
  let hi = 255;
  acc = 0;
  while (hi > 0 && acc + hist[hi] <= clip) { acc += hist[hi]; hi--; }
  if (hi <= lo) return gray.slice();
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const v = Math.round(((gray[i] - lo) * 255) / (hi - lo));
    out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return out;
}

/** Otsu's method: the grey level that best splits dark ink from light paper. Pixels <= result are "ink". */
export function otsuThreshold(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (const g of gray) hist[g]++;
  const total = gray.length;
  if (total === 0) return 128;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];
  let wB = 0;
  let sumB = 0;
  let best = -1;
  let bestT = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; bestT = t; }
  }
  return bestT;
}

/** Pixels above the threshold become white (255), the rest black (0). */
export function applyThreshold(gray: Uint8Array, threshold: number): Uint8Array {
  const out = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = gray[i] > threshold ? 255 : 0;
  return out;
}

/** Grey values -> RGBA pixels (for drawing back onto a canvas). */
export function grayToRgba(gray: Uint8Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length * 4);
  for (let i = 0; i < gray.length; i++) {
    out[i * 4] = gray[i]; out[i * 4 + 1] = gray[i]; out[i * 4 + 2] = gray[i]; out[i * 4 + 3] = 255;
  }
  return out;
}

/** Width and height written inside a PNG file's header, or null if the bytes are not a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || !sig.every((v, i) => bytes[i] === v)) return null;
  const u32 = (at: number) => ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
  return { width: u32(16), height: u32(20) };
}

/** Browser only. Opens a photo (phone rotation respected), shrinks it, cleans it up and returns it as PNG bytes. */
export async function prepareImage(file: Blob): Promise<PreparedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e: any) {
    throw new Error(`This picture could not be opened (${e?.message || 'unknown reason'}). Please use a JPG or PNG photo.`);
  }
  try {
    const { width, height } = computeScaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('This computer could not draw the picture. Please try a smaller photo.');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const img = ctx.getImageData(0, 0, width, height);
    const gray = stretchContrast(grayscale(img.data));
    const bw = applyThreshold(gray, otsuThreshold(gray));
    ctx.putImageData(new ImageData(new Uint8ClampedArray(grayToRgba(bw)), width, height), 0, 0);
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('Could not prepare the picture for reading.');
    return { png: new Uint8Array(await blob.arrayBuffer()), width, height };
  } finally {
    bitmap.close();
  }
}
