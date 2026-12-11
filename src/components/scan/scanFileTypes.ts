// Pure helpers that decide what kind of bill file the user gave us.
// No React, no file reading here - the caller passes in the first bytes.

export type ScanFileKind = 'pdf' | 'image' | 'spreadsheet' | 'text' | 'json' | 'unsupported';

export const ACCEPT_ATTR = '.pdf,.jpg,.jpeg,.png,.webp,.bmp,.gif,.txt,.csv,.xlsx,.xls,.json';

export const MAX_SCAN_FILE_BYTES = 25 * 1024 * 1024;

/** How many bytes from the start of the file detectScanFileKind needs to look at. */
export const SCAN_HEAD_BYTES = 32;

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const EXT_KIND: Record<string, ScanFileKind> = {
  pdf: 'pdf',
  jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', bmp: 'image', gif: 'image',
  xlsx: 'spreadsheet', xls: 'spreadsheet', csv: 'spreadsheet',
  txt: 'text',
  json: 'json',
};

function startsWith(b: Uint8Array, sig: number[], at = 0): boolean {
  if (b.length < at + sig.length) return false;
  return sig.every((v, i) => b[at + i] === v);
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).trim().toLowerCase();
}

// A real BMP file starts with "BM", has 4 reserved zero bytes at 6..9 and a known header size at 14.
// Checking more than "BM" stops a text file that starts with "BM ..." being taken for a picture.
function looksLikeBmp(b: Uint8Array): boolean {
  if (!startsWith(b, [0x42, 0x4d]) || b.length < 18) return false;
  const reservedZero = b[6] === 0 && b[7] === 0 && b[8] === 0 && b[9] === 0;
  const headerSize = b[14] | (b[15] << 8) | (b[16] << 16) | (b[17] << 24);
  return reservedZero && [12, 40, 52, 56, 64, 108, 124].includes(headerSize);
}

function kindFromMagic(b: Uint8Array, ext: string, mime: string): ScanFileKind | null {
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46])) return 'pdf'; // %PDF
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'image'; // JPEG
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47])) return 'image'; // PNG
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return 'image'; // RIFF....WEBP
  if (startsWith(b, [0x47, 0x49, 0x46, 0x38])) return 'image'; // GIF8
  if (looksLikeBmp(b)) return 'image';
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04])) {
    // A zip container: only an Excel workbook is accepted (Word, zip files etc. are not).
    return ext === 'xlsx' || mime === XLSX_MIME ? 'spreadsheet' : 'unsupported';
  }
  if (startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    // Old Office container: .xls is accepted, old .doc/.ppt are not.
    return ext === 'xls' ? 'spreadsheet' : 'unsupported';
  }
  return null;
}

function kindFromMime(mime: string): ScanFileKind | null {
  const m = mime.toLowerCase();
  if (m === 'application/pdf') return 'pdf';
  if (m.startsWith('image/') && m !== 'image/svg+xml') return 'image';
  if (m === XLSX_MIME || m === 'application/vnd.ms-excel' || m === 'text/csv') return 'spreadsheet';
  if (m === 'application/json') return 'json';
  if (m === 'text/plain') return 'text';
  return null;
}

/** Magic bytes first, file extension second, browser-reported type last. */
export function detectScanFileKind(name: string, mime: string, firstBytes: Uint8Array): ScanFileKind {
  const ext = extensionOf(name);
  const byMagic = kindFromMagic(firstBytes, ext, mime || '');
  if (byMagic) return byMagic;
  const byExt = EXT_KIND[ext];
  if (byExt) return byExt;
  return kindFromMime(mime || '') ?? 'unsupported';
}

/** Returns a plain-language message when the file is too big or empty, otherwise null. */
export function checkScanFileSize(name: string, sizeBytes: number): string | null {
  if (sizeBytes <= 0) return `"${name}" is empty. Please choose a file that has the bill in it.`;
  if (sizeBytes > MAX_SCAN_FILE_BYTES) {
    const mb = (sizeBytes / (1024 * 1024)).toFixed(1);
    return `"${name}" is ${mb} MB. Bills must be 25 MB or smaller - try a smaller photo or fewer pages.`;
  }
  return null;
}

export const UNSUPPORTED_MESSAGE =
  'This type of file cannot be used here. Please use a PDF, a photo (JPG/PNG), an Excel or CSV file, or a text file.';

/** Short plain name for showing in the queue. */
export function kindLabel(kind: ScanFileKind): string {
  switch (kind) {
    case 'pdf': return 'PDF';
    case 'image': return 'Photo';
    case 'spreadsheet': return 'Excel / CSV';
    case 'text': return 'Text';
    case 'json': return 'OCR JSON';
    default: return 'Not supported';
  }
}
