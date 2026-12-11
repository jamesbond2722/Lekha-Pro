/**
 * Decodes raw bytes exported from Tally.ERP 9 / TallyPrime (supports UTF-16LE,
 * UTF-16BE, UTF-8 BOM, and plain UTF-8) into a normalized JavaScript string.
 */
export function decodeTallyXmlBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  // Heuristic for BOM-less UTF-16LE (every second byte is 0x00 in ASCII tags)
  const sampleLen = Math.min(bytes.length, 80);
  let evenNulls = 0;
  let oddNulls = 0;
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) {
      if (i % 2 === 0) evenNulls += 1;
      else oddNulls += 1;
    }
  }
  if (oddNulls > 6 && evenNulls === 0) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (evenNulls > 6 && oddNulls === 0) {
    return new TextDecoder('utf-16be').decode(bytes);
  }

  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Strips Tally's invalid XML 1.0 character references (such as &#4; on Primary /
 * Not Applicable markers, &#1;-&#31; control codes, and bare unescaped ampersands)
 * so standard XML parsers never choke on real Tally exports.
 */
export function sanitizeTallyXml(rawXml: string): string {
  let xml = (rawXml || '').replace(/^\uFEFF/, '');

  // Normalize UTF-16 XML encoding declaration since JS strings are UTF-8/UTF-16 normalized
  xml = xml.replace(/(<\?xml[^>]*encoding\s*=\s*["'])utf-16(?:le|be)?(["'][^>]*\?>)/i, '$1UTF-8$2');

  // Remove invalid XML 1.0 decimal numeric character references (keeps 9=\t, 10=\n, 13=\r)
  xml = xml.replace(/&#(\d+);/g, (_match, decStr) => {
    const code = parseInt(decStr, 10);
    const isValid =
      code === 0x9 ||
      code === 0xa ||
      code === 0xd ||
      (code >= 0x20 && code <= 0x7e) ||
      code >= 0xa0;
    return isValid ? _match : '';
  });

  // Remove invalid XML 1.0 hex numeric character references (e.g. &#x04;, &#x1F;)
  xml = xml.replace(/&#x([0-9a-fA-F]+);/g, (_match, hexStr) => {
    const code = parseInt(hexStr, 16);
    const isValid =
      code === 0x9 ||
      code === 0xa ||
      code === 0xd ||
      (code >= 0x20 && code <= 0x7e) ||
      code >= 0xa0;
    return isValid ? _match : '';
  });

  // Strip raw ASCII control characters disallowed in XML 1.0 (0x00-0x08, 0x0B-0x0C, 0x0E-0x1F, 0x7F)
  // eslint-disable-next-line no-control-regex
  xml = xml.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Escape stray bare ampersands not starting a valid XML entity reference
  xml = xml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');

  return xml.trim();
}

/**
 * Cleans Tally's internal markers (like "\u0004 Primary" -> "Primary") from field text.
 */
export function cleanTallyText(value: string | null | undefined): string {
  if (!value) return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\x00-\x1F\x7F]/g, ' ').replace(/\s+/g, ' ').trim();
}
