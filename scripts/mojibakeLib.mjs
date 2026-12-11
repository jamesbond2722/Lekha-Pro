/**
 * mojibakeLib.mjs
 * Shared, pure helpers for scripts/fix-mojibake.mjs and scripts/check-encoding.mjs.
 *
 * "Mojibake" here = UTF-8 text that was wrongly read as Windows-1252 and saved
 * again, so "—" (E2 80 94) became "â€”". Windows-1252 differs from Latin-1 in
 * bytes 0x80-0x9F (for example 0x80 is "€", 0x94 is "”"), so a plain Latin-1
 * round trip would damage those characters. We therefore turn each character
 * back into its Windows-1252 byte before decoding as UTF-8.
 */

// Windows-1252 characters for bytes 0x80-0x9F. Five bytes are undefined; they
// show up as the matching control character (U+0081 etc.) or not at all.
const CP1252_HIGH = [
  0x20ac, 0x0081, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021,
  0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, 0x008d, 0x017d, 0x008f,
  0x0090, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x009d, 0x017e, 0x0178,
];

const CHAR_TO_BYTE = new Map();
CP1252_HIGH.forEach((cp, i) => CHAR_TO_BYTE.set(cp, 0x80 + i));

/** Byte value (0-255) a character stands for in Windows-1252, or -1. */
function byteOf(ch) {
  const cp = ch.codePointAt(0);
  if (cp === undefined) return -1;
  if (cp < 0x80) return cp;
  if (cp >= 0xa0 && cp <= 0xff) return cp;
  return CHAR_TO_BYTE.has(cp) ? CHAR_TO_BYTE.get(cp) : -1;
}

const strictDecoder = new TextDecoder('utf-8', { fatal: true });

/**
 * Try to read ONE garbled character starting at text[i].
 * Returns { length, text } (length = how many characters were consumed) or null.
 */
function decodeAt(text, i) {
  const lead = byteOf(text[i]);
  if (lead < 0xc2 || lead > 0xf4) return null;
  const need = lead >= 0xf0 ? 3 : lead >= 0xe0 ? 2 : 1;
  const bytes = [lead];
  for (let k = 1; k <= need; k++) {
    const ch = text[i + k];
    if (ch === undefined) return null;
    const b = byteOf(ch);
    if (b < 0x80 || b > 0xbf) return null;
    bytes.push(b);
  }
  try {
    const out = strictDecoder.decode(Uint8Array.from(bytes));
    return { length: need + 1, text: out };
  } catch {
    return null;
  }
}

/**
 * Repair garbled segments only. Everything that is not a garbled sequence is
 * left exactly as it was. Returns the fixed text and a list of what changed.
 */
export function repairMojibake(text) {
  let out = '';
  const changes = [];
  let i = 0;
  while (i < text.length) {
    const hit = decodeAt(text, i);
    if (hit) {
      out += hit.text;
      changes.push({ from: text.slice(i, i + hit.length), to: hit.text, index: i });
      i += hit.length;
    } else {
      out += text[i];
      i += 1;
    }
  }
  return { text: out, changes };
}

/** List the garbled sequences in a text without changing anything. */
export function findMojibake(text) {
  return repairMojibake(text).changes;
}

/** Line numbers (1-based) and the garbled pieces on each line. */
export function findMojibakeByLine(text) {
  const result = [];
  const lines = text.split(/\r\n|\n|\r/);
  lines.forEach((line, idx) => {
    const found = findMojibake(line);
    if (found.length > 0) {
      result.push({ line: idx + 1, found: found.map((c) => c.from), preview: line.trim().slice(0, 120) });
    }
  });
  return result;
}

/** Strip a leading UTF-8 byte-order mark from decoded text. */
export function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
