// path: src/adapters/qr.ts
// QR extraction using jsQR (or similar). UNRUN. Antigravity runs on real page images.

export interface QrPayload { page: number; text: string }

export interface QrOptions {
  imageDataPerPage: ImageData[];
}

export interface JsQrFunction {
  (data: Uint8ClampedArray, width: number, height: number): { data: string } | null;
}

export function extractQrsFromPages(opts: QrOptions, jsQR: JsQrFunction): QrPayload[] {
  const out: QrPayload[] = [];
  for (let i = 0; i < opts.imageDataPerPage.length; i++) {
    const img = opts.imageDataPerPage[i];
    const found = jsQR(img.data, img.width, img.height);
    if (found && found.data) out.push({ page: i, text: found.data });
  }
  return out;
}
