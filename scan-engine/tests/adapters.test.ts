// path: tests/adapters.test.ts
// Most of these tests are UNRUN in a Node environment; they are structure assertions only.
import { describe, it, expect } from 'vitest';
import { fileHashHex } from '../src/adapters/fileHash';
import { extractQrsFromPages } from '../src/adapters/qr';

describe('S14 adapters (structure only)', () => {
  it('fileHashHex produces 64 hex characters', async () => {
    const h = await fileHashHex(new Uint8Array([1, 2, 3, 4]));
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it('QR extraction returns nothing when no payloads are found', () => {
    const pages = [{ data: new Uint8ClampedArray(10 * 10 * 4), width: 10, height: 10 }];
    const stub = (_d: Uint8ClampedArray, _w: number, _h: number) => null;
    const out = extractQrsFromPages({ imageDataPerPage: pages as any }, stub as any);
    expect(out).toEqual([]);
  });

  it('QR extraction returns the payload when the scanner finds one', () => {
    const pages = [{ data: new Uint8ClampedArray(10 * 10 * 4), width: 10, height: 10 }];
    const stub = () => ({ data: 'irn=abc' });
    const out = extractQrsFromPages({ imageDataPerPage: pages as any }, stub as any);
    expect(out[0]).toEqual({ page: 0, text: 'irn=abc' });
  });
});
