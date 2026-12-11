// path: src/adapters/fileHash.ts
// SHA-256 hex of file bytes. Uses Web Crypto when available, Node crypto otherwise.
// UNRUN in browser bundles; Antigravity runs both environments.

export async function fileHashHex(bytes: Uint8Array): Promise<string> {
  const wc = (globalThis as any).crypto?.subtle as SubtleCrypto | undefined;
  if (wc) {
    const buf = await wc.digest('SHA-256', bytes as unknown as BufferSource);
    return toHex(new Uint8Array(buf));
  }
  // Node fallback — dynamic import so bundlers do not pull it into the browser.
  const nodeCrypto = await (new Function('return import("crypto")')() as Promise<typeof import('crypto')>);
  const h = nodeCrypto.createHash('sha256');
  h.update(Buffer.from(bytes));
  return h.digest('hex');
}

function toHex(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}
