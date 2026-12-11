import React from 'react';

interface VersionSpec {
  size: number;
  totalCodewords: number;
  dataPerBlock: number;
  ecPerBlock: number;
  blocks: number;
  align: number[];
}

// ISO/IEC 18004 Versions 1-10, Error Correction Level L (covers UPI URIs & e-Invoice signed QR strings)
const VERSIONS: VersionSpec[] = [
  { size: 21, totalCodewords: 26, dataPerBlock: 19, ecPerBlock: 7, blocks: 1, align: [] },
  { size: 25, totalCodewords: 44, dataPerBlock: 34, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { size: 29, totalCodewords: 70, dataPerBlock: 55, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { size: 33, totalCodewords: 100, dataPerBlock: 80, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { size: 37, totalCodewords: 134, dataPerBlock: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { size: 41, totalCodewords: 172, dataPerBlock: 68, ecPerBlock: 18, blocks: 2, align: [6, 20, 34] },
  { size: 45, totalCodewords: 210, dataPerBlock: 97, ecPerBlock: 22, blocks: 2, align: [6, 22, 38] },
  { size: 49, totalCodewords: 252, dataPerBlock: 120, ecPerBlock: 24, blocks: 2, align: [6, 24, 42] },
  { size: 53, totalCodewords: 294, dataPerBlock: 140, ecPerBlock: 28, blocks: 2, align: [6, 26, 46] },
  { size: 57, totalCodewords: 342, dataPerBlock: 114, ecPerBlock: 30, blocks: 3, align: [6, 28, 46] }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array<number>(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (factor === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      res[i + j] ^= gfMul(gen[j], factor);
    }
  }
  return res.slice(data.length);
}

/** Calculates 15-bit BCH format string for EC level L (01) and mask 0..7. */
export function calcQrFormatBits(maskId: number): number {
  const data = (0b01 << 3) | (maskId & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function encodeBytesToCodewords(bytes: Uint8Array, spec: VersionSpec): number[] {
  const totalDataCw = spec.dataPerBlock * spec.blocks;
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  const sizeNum = spec.size;
  const ver = Math.round((sizeNum - 17) / 4);
  pushBits(bytes.length, ver >= 10 ? 16 : 8);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = totalDataCw * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataCw.push(byte);
  }
  const pads = [0xec, 0x11];
  for (let p = 0; dataCw.length < totalDataCw; p++) dataCw.push(pads[p & 1]);

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCw.slice(b * spec.dataPerBlock, (b + 1) * spec.dataPerBlock);
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, spec.ecPerBlock));
  }

  const out: number[] = [];
  for (let i = 0; i < spec.dataPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) out.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) out.push(ecBlocks[b][i]);
  }
  return out;
}

function placePatterns(size: number, align: number[]) {
  const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFixed = (r: number, c: number, v: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = v;
      reserved[r][c] = 1;
    }
  };

  const finder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const rr = row + dr;
        const cc = col + dc;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(rr, cc, dark ? 1 : 0);
      }
    }
  };

  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0 ? 1 : 0);
    setFixed(i, 6, i % 2 === 0 ? 1 : 0);
  }
  setFixed(size - 8, 8, 1); // Dark module

  for (const r of align) {
    for (const c of align) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFixed(r + dr, c + dc, dark ? 1 : 0);
        }
      }
    }
  }

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) reserved[8][size - 1 - i] = 1;
  for (let i = 0; i < 7; i++) reserved[size - 1 - i][8] = 1;

  return { modules, reserved };
}

function writeFormat(modules: Int8Array[], size: number, maskId: number) {
  const fmt = calcQrFormatBits(maskId);
  const bit = (i: number) => (fmt >> i) & 1;
  for (let i = 0; i <= 5; i++) modules[8][i] = bit(14 - i);
  modules[8][7] = bit(8);
  modules[8][8] = bit(7);
  modules[7][8] = bit(6);
  for (let i = 0; i < 6; i++) modules[5 - i][8] = bit(5 - i);
  for (let i = 0; i < 7; i++) modules[size - 1 - i][8] = bit(14 - i);
  for (let i = 0; i < 8; i++) modules[8][size - 8 + i] = bit(7 - i);
}

/** Generates a 2D boolean matrix (`true` = dark module) for any string up to 154 bytes. */
export function buildQrMatrix(text: string): boolean[][] {
  let bytes = new TextEncoder().encode(text);
  const maxBytes = VERSIONS[VERSIONS.length - 1].dataPerBlock * VERSIONS[VERSIONS.length - 1].blocks - 3;
  if (bytes.length > maxBytes) bytes = bytes.slice(0, maxBytes);

  const spec =
    VERSIONS.find((v) => v.dataPerBlock * v.blocks - 2 >= bytes.length) || VERSIONS[VERSIONS.length - 1];
  const codewords = encodeBytesToCodewords(bytes, spec);
  const { size } = spec;
  const { modules, reserved } = placePatterns(size, spec.align);

  // Zigzag fill raw data bits cleanly
  let cwIdx = 0;
  let bitIdx = 7;
  const nextBit = () => {
    if (cwIdx >= codewords.length) return 0;
    const b = (codewords[cwIdx] >> bitIdx) & 1;
    bitIdx -= 1;
    if (bitIdx < 0) {
      bitIdx = 7;
      cwIdx += 1;
    }
    return b;
  };

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((size - 1 - right) >> 1) % 2 === 0;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (!reserved[r][c]) modules[r][c] = nextBit();
      }
    }
  }

  // Pick mask 0..3 with balanced dark/light ratio (fast & clean)
  const maskFn = (m: number, r: number, c: number): boolean => {
    if (m === 0) return (r + c) % 2 === 0;
    if (m === 1) return r % 2 === 0;
    if (m === 2) return c % 3 === 0;
    return (r + c) % 3 === 0;
  };

  let bestMask = 0;
  let bestDiff = Infinity;
  let bestGrid: boolean[][] = [];
  for (let m = 0; m < 4; m++) {
    const grid = modules.map((row, r) =>
      Array.from(row, (val, c) => (reserved[r][c] ? val === 1 : (val ^ (maskFn(m, r, c) ? 1 : 0)) === 1))
    );
    const fmtGrid = grid.map((row) => [...row]);
    const tmpModules = fmtGrid.map((row) => Int8Array.from(row, (b) => (b ? 1 : 0)));
    writeFormat(tmpModules, size, m);
    let dark = 0;
    const finalGrid = tmpModules.map((row) =>
      Array.from(row, (v) => {
        if (v === 1) dark++;
        return v === 1;
      })
    );
    const pct = (dark * 100) / (size * size);
    const diff = Math.abs(pct - 50);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestMask = m;
      bestGrid = finalGrid;
    }
  }
  void bestMask;
  return bestGrid;
}

export const QrCodeSvg: React.FC<{ value: string; size?: number; label?: string }> = ({
  value,
  size = 84,
  label = 'Scan UPI QR to Pay'
}) => {
  const matrix = buildQrMatrix(value);
  const dim = matrix.length + 8; // 4-module quiet zone per ISO 18004
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${dim} ${dim}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="bg-white text-black border border-black shrink-0 print:color-adjust-exact"
    >
      <rect width={dim} height={dim} fill="white" />
      {matrix.map((row, r) =>
        row.map((dark, c) =>
          dark ? <rect key={`${r}_${c}`} x={c + 4} y={r + 4} width={1} height={1} fill="currentColor" /> : null
        )
      )}
    </svg>
  );
};
