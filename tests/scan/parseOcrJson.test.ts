import { describe, expect, it } from 'vitest';
import { parseOcrJson } from '../../src/components/scan/parseOcrJson';

const DOC = { id: 'd1', fileName: 'a.json', fileHash: 'h', source: 'ocr', pages: [{ index: 0, width: 10, height: 10, words: [] }] };

describe('parseOcrJson', () => {
  it('accepts a document directly', () => {
    expect(parseOcrJson(JSON.stringify(DOC)).id).toBe('d1');
  });
  it('accepts a document wrapped in { doc }', () => {
    expect(parseOcrJson(JSON.stringify({ doc: DOC })).id).toBe('d1');
  });
  it('gives a plain message for broken JSON', () => {
    expect(() => parseOcrJson('{ not json')).toThrow('could not be read');
  });
  it('gives a plain message when it is not an OCR export', () => {
    expect(() => parseOcrJson('null')).toThrow('not an OCR bill export');
    expect(() => parseOcrJson('42')).toThrow('not an OCR bill export');
    expect(() => parseOcrJson('{"hello":1}')).toThrow('not an OCR bill export');
  });
});
