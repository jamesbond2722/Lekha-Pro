import { cleanTallyText } from '../../src/services/tallyXmlSanitizer';

export interface XmlBlockMatch {
  attrs: string;
  body: string;
}

export function unescapeTallyEntities(raw: string): string {
  if (!raw) return '';
  let out = raw;
  if (out.includes('&')) {
    out = out
      .replace(/&#(\d+);/g, (_m, dec) => {
        const code = parseInt(dec, 10);
        return code === 9 || code === 10 || code === 13 || code >= 32 ? String.fromCharCode(code) : '';
      })
      .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
        const code = parseInt(hex, 16);
        return code === 9 || code === 10 || code === 13 || code >= 32 ? String.fromCharCode(code) : '';
      })
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }
  return cleanTallyText(out);
}

/**
 * Iterative case-insensitive `<TAG ...>...</TAG>` block extractor that works
 * cleanly on large Tally XML responses without building a full DOM tree or
 * duplicating huge strings via global regex sanitization.
 */
export function extractXmlBlocks(xml: string, tagName: string): XmlBlockMatch[] {
  const results: XmlBlockMatch[] = [];
  if (!xml) return results;
  const upper = xml.toUpperCase();
  const openToken = `<${tagName.toUpperCase()}`;
  const closeToken = `</${tagName.toUpperCase()}>`;
  const tokenLen = openToken.length;
  const closeLen = closeToken.length;
  let pos = 0;

  while (pos < upper.length) {
    const start = upper.indexOf(openToken, pos);
    if (start === -1) break;
    const afterChar = upper.charCodeAt(start + tokenLen);
    // Require whitespace (32,9,10,13), '>' (62), or '/' (47) so <LEDGER> does not match <LEDGERNAME> or <LEDGERENTRIES.LIST>
    const isBoundary =
      afterChar === 62 || afterChar === 47 || afterChar === 32 || afterChar === 9 || afterChar === 10 || afterChar === 13;
    if (!isBoundary) {
      pos = start + tokenLen;
      continue;
    }

    const gt = upper.indexOf('>', start + tokenLen);
    if (gt === -1) break;
    const attrs = xml.slice(start + tokenLen, gt);
    if (xml.charCodeAt(gt - 1) === 47) {
      results.push({ attrs: attrs.slice(0, -1), body: '' });
      pos = gt + 1;
      continue;
    }

    const closeIdx = upper.indexOf(closeToken, gt + 1);
    if (closeIdx === -1) {
      pos = gt + 1;
      continue;
    }
    results.push({ attrs, body: xml.slice(gt + 1, closeIdx) });
    pos = closeIdx + closeLen;
  }

  return results;
}

export function readXmlAttr(attrs: string, attrName: string): string {
  if (!attrs) return '';
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(attrs);
  return unescapeTallyEntities(m?.[1] ?? m?.[2] ?? '');
}

export function readXmlTagText(block: string, tagName: string): string {
  if (!block) return '';
  const upper = block.toUpperCase();
  const openToken = `<${tagName.toUpperCase()}`;
  const closeToken = `</${tagName.toUpperCase()}>`;
  let pos = 0;
  while (pos < upper.length) {
    const start = upper.indexOf(openToken, pos);
    if (start === -1) return '';
    const ch = upper.charCodeAt(start + openToken.length);
    if (ch !== 62 && ch !== 32 && ch !== 9 && ch !== 10 && ch !== 13 && ch !== 47) {
      pos = start + openToken.length;
      continue;
    }
    const gt = upper.indexOf('>', start + openToken.length);
    if (gt === -1) return '';
    if (block.charCodeAt(gt - 1) === 47) return '';
    const closeIdx = upper.indexOf(closeToken, gt + 1);
    if (closeIdx === -1) return '';
    const inner = block.slice(gt + 1, closeIdx);
    // Strip any accidental child tags before unescaping
    const plain = inner.includes('<') ? inner.replace(/<[^>]*>/g, ' ') : inner;
    return unescapeTallyEntities(plain);
  }
  return '';
}

export function readAllXmlTagTexts(block: string, tagName: string): string[] {
  return extractXmlBlocks(block, tagName)
    .map((m) => unescapeTallyEntities(m.body.includes('<') ? m.body.replace(/<[^>]*>/g, ' ') : m.body))
    .filter(Boolean);
}

/** Strips all nested `*.LIST` child blocks iteratively so parent `<OPENINGBALANCE>` or `<AMOUNT>` is never shadowed by sub-allocations. */
export function stripAllNestedListBlocks(block: string): string {
  if (!block || !block.includes('.LIST')) return block;
  let current = block;
  let prev = '';
  let passes = 0;
  // Iterate up to 6 times so nested *.LIST blocks (e.g. CATEGORYALLOCATIONS.LIST -> COSTCENTREALLOCATIONS.LIST) strip cleanly inside-out
  while (current !== prev && passes < 6) {
    prev = current;
    current = current.replace(
      /<([A-Za-z0-9_.]+)\.LIST\b[^>]*>(?:(?!<\/\1\.LIST>)[\s\S])*<\/\1\.LIST>/gi,
      ''
    );
    passes += 1;
  }
  return current;
}

/** Extracts direct child tags while skipping blocks wrapped inside ANY nested `.LIST` sub-collection. */
export function readTopTagText(block: string, tagName: string): string {
  return readXmlTagText(stripAllNestedListBlocks(block), tagName);
}
