/**
 * src/utils/xlsxStylesAndZip.ts
 * ---------------------------------------------------------------------------
 * Industry-Grade Office Open XML (.xlsx) Stylesheet & Compressed ZIP Builder:
 *   - Supports real ZIP DEFLATE compression (method 8) via browser/Electron
 *     `CompressionStream('deflate-raw')` or optional sync compressor (Node
 *     `zlib.deflateRawSync`), shrinking large 4-5 MB exports down to ~200-400 KB.
 *   - Style 20: Subtle muted wrapped Date/Type/Vch No on child rows so Excel
 *     AutoFilter keeps all line items of a voucher intact without visual clutter.
 * ---------------------------------------------------------------------------
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export const XLSX_STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="3">` +
  `<numFmt numFmtId="164" formatCode="&quot;₹&quot;#,##,##0.00"/>` +
  `<numFmt numFmtId="165" formatCode="#,##0.00"/>` +
  `<numFmt numFmtId="166" formatCode="&quot;₹&quot;#,##,##0.00&quot; Dr&quot;;&quot;₹&quot;#,##,##0.00&quot; Cr&quot;;&quot;-&quot;"/>` +
  `</numFmts>` +
  `<fonts count="9">` +
  `<font><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>` +
  `<font><b/><sz val="13"/><name val="Calibri"/><color rgb="FF1E3A5F"/></font>` +
  `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font>` +
  `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF0F172A"/></font>` +
  `<font><i/><sz val="9.5"/><name val="Calibri"/><color rgb="FF475569"/></font>` +
  `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF1E3A5F"/></font>` +
  `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF065F46"/></font>` +
  `<font><b/><sz val="10"/><name val="Calibri"/><color rgb="FF92400E"/></font>` +
  `<font><sz val="9"/><name val="Calibri"/><color rgb="FF94A3B8"/></font>` +
  `</fonts>` +
  `<fills count="9">` +
  `<fill><patternFill patternType="none"/></fill>` +
  `<fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFE2E8F0"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F8"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFAFAFA"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill>` +
  `</fills>` +
  `<borders count="5">` +
  `<border/>` +
  `<border><bottom style="medium"><color rgb="FF0F172A"/></bottom></border>` +
  `<border><top style="thin"><color rgb="FF334155"/></top><bottom style="double"><color rgb="FF0F172A"/></bottom></border>` +
  `<border><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom></border>` +
  `<border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom></border>` +
  `</borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="21">` +
  /* 0  */ `<xf numFmtId="0" fontId="0" fillId="0" borderId="4" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  /* 1  */ `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>` +
  /* 2  */ `<xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf>` +
  /* 3  */ `<xf numFmtId="164" fontId="0" fillId="0" borderId="4" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 4  */ `<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
  /* 5  */ `<xf numFmtId="164" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>` +
  /* 6  */ `<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>` +
  /* 7  */ `<xf numFmtId="0" fontId="5" fillId="4" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  /* 8  */ `<xf numFmtId="164" fontId="5" fillId="4" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 9  */ `<xf numFmtId="165" fontId="0" fillId="0" borderId="4" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 10 */ `<xf numFmtId="166" fontId="0" fillId="0" borderId="4" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 11 */ `<xf numFmtId="166" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>` +
  /* 12 */ `<xf numFmtId="0" fontId="0" fillId="0" borderId="4" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="center" wrapText="1"/></xf>` +
  /* 13 */ `<xf numFmtId="0" fontId="0" fillId="5" borderId="4" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1" indent="2"/></xf>` +
  /* 14 */ `<xf numFmtId="164" fontId="0" fillId="5" borderId="4" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 15 */ `<xf numFmtId="0" fontId="4" fillId="6" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1" indent="2"/></xf>` +
  /* 16 */ `<xf numFmtId="0" fontId="0" fillId="5" borderId="4" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>` +
  /* 17 */ `<xf numFmtId="164" fontId="0" fillId="5" borderId="4" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 18 */ `<xf numFmtId="164" fontId="6" fillId="7" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 19 */ `<xf numFmtId="164" fontId="7" fillId="8" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf>` +
  /* 20 */ `<xf numFmtId="0" fontId="8" fillId="5" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" horizontal="center" wrapText="1"/></xf>` +
  `</cellXfs></styleSheet>`;

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  compressedData?: Uint8Array;
  method?: 0 | 8;
}

function tryNodeDeflateRawSync(data: Uint8Array): Uint8Array | null {
  try {
    const req = typeof require === 'function' ? require : null;
    if (!req) return null;
    const zlib = req('zlib');
    if (typeof zlib?.deflateRawSync === 'function') {
      const buf = zlib.deflateRawSync(data, { level: 6 });
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
  } catch { /* renderer without nodeIntegration uses async CompressionStream */ }
  return null;
}

async function deflateRawAsync(data: Uint8Array): Promise<Uint8Array | null> {
  const syncRes = tryNodeDeflateRawSync(data);
  if (syncRes) return syncRes;
  try {
    if (typeof CompressionStream === 'undefined') return null;
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    void writer.write(data as unknown as BufferSource);
    void writer.close();
    const reader = cs.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) { chunks.push(value); total += value.length; }
    }
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) { out.set(c, pos); pos += c.length; }
    return out;
  } catch {
    return null;
  }
}

function assembleZip(entries: ZipEntryInput[]): Uint8Array {
  const enc = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = enc.encode(entry.name);
    const raw = entry.data;
    const method: 0 | 8 = entry.compressedData && entry.compressedData.length < raw.length ? 8 : 0;
    const payload = method === 8 ? entry.compressedData! : raw;
    const crc = crc32(raw);

    const local = new Uint8Array(30 + nameBytes.length + payload.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, payload.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(payload, 30 + nameBytes.length);
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, payload.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const p of localParts) { out.set(p, pos); pos += p.length; }
  for (const p of centralParts) { out.set(p, pos); pos += p.length; }
  out.set(eocd, pos);
  return out;
}

export function buildXlsxZipArchive(entries: Array<{ name: string; data: Uint8Array }>): Uint8Array {
  return assembleZip(
    entries.map((e) => {
      const deflated = tryNodeDeflateRawSync(e.data);
      return deflated ? { name: e.name, data: e.data, compressedData: deflated, method: 8 } : { name: e.name, data: e.data, method: 0 };
    }),
  );
}

export async function buildCompressedXlsxZipArchiveAsync(
  entries: Array<{ name: string; data: Uint8Array }>,
): Promise<Uint8Array> {
  const prepared: ZipEntryInput[] = await Promise.all(
    entries.map(async (e) => {
      const deflated = await deflateRawAsync(e.data);
      return deflated ? { name: e.name, data: e.data, compressedData: deflated, method: 8 } : { name: e.name, data: e.data, method: 0 };
    }),
  );
  return assembleZip(prepared);
}
