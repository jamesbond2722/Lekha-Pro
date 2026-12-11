#!/usr/bin/env node
/**
 * Generates a crisp Windows multi-size PNG-in-ICO icon (build/icon.ico) using pure Node zlib.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as zlib from 'zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const tag = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])), 0);
  return Buffer.concat([len, tag, data, crc]);
}

function renderLogoPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const r = size * 0.44;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const dx = Math.abs(x + 0.5 - cx);
      const dy = Math.abs(y + 0.5 - cx);
      const corner = Math.max(0, dx - (r - size * 0.14)) ** 2 + Math.max(0, dy - (r - size * 0.14)) ** 2;
      if (dx > r || dy > r || corner > (size * 0.14) ** 2) {
        raw[px] = 0; raw[px + 1] = 0; raw[px + 2] = 0; raw[px + 3] = 0;
        continue;
      }
      const nx = x / size;
      const ny = y / size;
      const isBorder = dx > r - size * 0.05 || dy > r - size * 0.05;
      // Crisp gold 'L' ledger mark + horizontal ledger lines
      const isLVert = nx >= 0.27 && nx <= 0.37 && ny >= 0.25 && ny <= 0.75;
      const isLBase = nx >= 0.27 && nx <= 0.62 && ny >= 0.65 && ny <= 0.75;
      const isLine1 = nx >= 0.46 && nx <= 0.73 && ny >= 0.30 && ny <= 0.37;
      const isLine2 = nx >= 0.46 && nx <= 0.73 && ny >= 0.45 && ny <= 0.52;
      if (isBorder || isLVert || isLBase || isLine1 || isLine2) {
        raw[px] = 245; raw[px + 1] = 158; raw[px + 2] = 11; raw[px + 3] = 255; // #F59E0B gold
      } else {
        raw[px] = 15; raw[px + 1] = 23; raw[px + 2] = 42; raw[px + 3] = 255;   // #0F172A slate navy
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

const sizes = [256, 64, 48, 32, 16];
const pngs = sizes.map((s) => ({ size: s, buf: renderLogoPng(s) }));
const header = Buffer.alloc(6 + pngs.length * 16);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pngs.length, 4);

let offset = header.length;
pngs.forEach((p, idx) => {
  const dir = 6 + idx * 16;
  header[dir] = p.size >= 256 ? 0 : p.size;
  header[dir + 1] = p.size >= 256 ? 0 : p.size;
  header.writeUInt16LE(1, dir + 4);
  header.writeUInt16LE(32, dir + 6);
  header.writeUInt32LE(p.buf.length, dir + 8);
  header.writeUInt32LE(offset, dir + 12);
  offset += p.buf.length;
});

fs.mkdirSync(path.resolve('build'), { recursive: true });
fs.writeFileSync(path.resolve('build/icon.ico'), Buffer.concat([header, ...pngs.map((p) => p.buf)]));
fs.writeFileSync(path.resolve('build/icon.png'), pngs[0].buf);
console.log('Generated build/icon.ico and build/icon.png');
