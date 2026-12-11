import { describe, expect, it } from 'vitest';
import {
  ACCEPT_ATTR,
  MAX_SCAN_FILE_BYTES,
  checkScanFileSize,
  detectScanFileKind,
  kindLabel,
} from '../../src/components/scan/scanFileTypes';

const bytes = (...nums: number[]) => {
  const b = new Uint8Array(32);
  nums.forEach((n, i) => (b[i] = n));
  return b;
};
const ascii = (s: string) => {
  const b = new Uint8Array(32);
  for (let i = 0; i < s.length && i < 32; i++) b[i] = s.charCodeAt(i);
  return b;
};
const NONE = new Uint8Array(0);

const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const GIF = ascii('GIF89a');
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50);
const WAV = bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45);
const BMP = (() => {
  const b = bytes(0x42, 0x4d);
  b[14] = 40; // standard header size
  return b;
})();
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04);
const OLE = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);

describe('detectScanFileKind - magic bytes', () => {
  it('recognises each picture and PDF format by its first bytes', () => {
    expect(detectScanFileKind('a.pdf', 'application/pdf', PDF)).toBe('pdf');
    expect(detectScanFileKind('a.jpg', 'image/jpeg', JPG)).toBe('image');
    expect(detectScanFileKind('a.png', 'image/png', PNG)).toBe('image');
    expect(detectScanFileKind('a.gif', 'image/gif', GIF)).toBe('image');
    expect(detectScanFileKind('a.webp', 'image/webp', WEBP)).toBe('image');
    expect(detectScanFileKind('a.bmp', 'image/bmp', BMP)).toBe('image');
  });

  it('trusts the bytes over a wrong extension', () => {
    expect(detectScanFileKind('bill.txt', '', PNG)).toBe('image');
    expect(detectScanFileKind('photo.jpg', '', PDF)).toBe('pdf');
    expect(detectScanFileKind('bill.json', 'application/json', PDF)).toBe('pdf');
    expect(detectScanFileKind('scan.pdf', 'application/pdf', JPG)).toBe('image');
    expect(detectScanFileKind('noextension', '', WEBP)).toBe('image');
  });

  it('does not treat RIFF audio as a WEBP picture', () => {
    expect(detectScanFileKind('sound.wav', 'audio/wav', WAV)).toBe('unsupported');
  });

  it('does not treat a text file that starts with "BM" as a BMP picture', () => {
    expect(detectScanFileKind('bill.txt', 'text/plain', ascii('BM Traders invoice 1001'))).toBe('text');
  });

  it('accepts a zip container only when it is an Excel file', () => {
    expect(detectScanFileKind('stock.xlsx', '', ZIP)).toBe('spreadsheet');
    expect(
      detectScanFileKind('x', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ZIP),
    ).toBe('spreadsheet');
    expect(detectScanFileKind('letter.docx', '', ZIP)).toBe('unsupported');
    expect(detectScanFileKind('bills.zip', 'application/zip', ZIP)).toBe('unsupported');
  });

  it('accepts an old Office container only when it is .xls', () => {
    expect(detectScanFileKind('old.xls', '', OLE)).toBe('spreadsheet');
    expect(detectScanFileKind('old.doc', '', OLE)).toBe('unsupported');
  });
});

describe('detectScanFileKind - extension and type fallback', () => {
  it('uses the extension when the bytes say nothing (any letter case)', () => {
    expect(detectScanFileKind('Bill.TXT', '', ascii('hello'))).toBe('text');
    expect(detectScanFileKind('rows.csv', '', ascii('a,b'))).toBe('spreadsheet');
    expect(detectScanFileKind('doc.JSON', '', ascii('{}'))).toBe('json');
    expect(detectScanFileKind('a.JPEG', '', NONE)).toBe('image');
    expect(detectScanFileKind('a.pdf', '', NONE)).toBe('pdf');
    expect(detectScanFileKind('a.xlsx', '', NONE)).toBe('spreadsheet');
    expect(detectScanFileKind('a.xls', '', NONE)).toBe('spreadsheet');
  });

  it('uses the extension after the LAST dot', () => {
    expect(detectScanFileKind('invoice.v2.final.txt', '', ascii('x'))).toBe('text');
  });

  it('falls back to the browser-reported type when there is no known extension', () => {
    expect(detectScanFileKind('clipboard', 'image/png', NONE)).toBe('image');
    expect(detectScanFileKind('clipboard', 'application/pdf', NONE)).toBe('pdf');
    expect(detectScanFileKind('notes', 'text/plain', ascii('hi'))).toBe('text');
  });

  it('marks everything else as unsupported', () => {
    expect(detectScanFileKind('setup.exe', 'application/x-msdownload', bytes(0x4d, 0x5a))).toBe('unsupported');
    expect(detectScanFileKind('letter.docx', '', ascii('abc'))).toBe('unsupported');
    expect(detectScanFileKind('logo.svg', 'image/svg+xml', ascii('<svg'))).toBe('unsupported');
    expect(detectScanFileKind('mystery', '', NONE)).toBe('unsupported');
  });
});

describe('checkScanFileSize', () => {
  it('allows files up to exactly 25 MB', () => {
    expect(checkScanFileSize('a.pdf', MAX_SCAN_FILE_BYTES)).toBeNull();
    expect(checkScanFileSize('a.pdf', 1)).toBeNull();
  });
  it('gives a friendly message above 25 MB', () => {
    const msg = checkScanFileSize('big.pdf', MAX_SCAN_FILE_BYTES + 1);
    expect(msg).toContain('big.pdf');
    expect(msg).toContain('25 MB');
  });
  it('gives a friendly message for an empty file', () => {
    expect(checkScanFileSize('empty.txt', 0)).toContain('empty');
  });
});

describe('constants and labels', () => {
  it('ACCEPT_ATTR lists exactly the allowed extensions', () => {
    expect(ACCEPT_ATTR).toBe('.pdf,.jpg,.jpeg,.png,.webp,.bmp,.gif,.txt,.csv,.xlsx,.xls,.json');
  });
  it('kindLabel gives plain names', () => {
    expect(kindLabel('pdf')).toBe('PDF');
    expect(kindLabel('image')).toBe('Photo');
    expect(kindLabel('spreadsheet')).toBe('Excel / CSV');
    expect(kindLabel('text')).toBe('Text');
    expect(kindLabel('json')).toBe('OCR JSON');
    expect(kindLabel('unsupported')).toBe('Not supported');
  });
});
