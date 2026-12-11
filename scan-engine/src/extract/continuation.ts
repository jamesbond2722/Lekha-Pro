// path: src/extract/continuation.ts
import type { Issue, OcrPage } from '../core/types';
import type { Line } from '../layout/lines';
import type { TableHeaderResult } from './tableHeader';

export interface JoinPagesResult {
  allLines: Line[];
  pageForLine: number[];
  issues: Issue[];
}

export function joinPages(
  pages: OcrPage[],
  headersByPage: (TableHeaderResult | null)[],
  linesByPage: Line[][],
): JoinPagesResult {
  const issues: Issue[] = [];
  const allLines: Line[] = [];
  const pageForLine: number[] = [];

  for (let i = 0; i < pages.length; i++) {
    const lines = linesByPage[i] ?? [];
    const hdr = headersByPage[i];
    if (!lines.length) continue;

    let startIdx = 0;
    if (hdr && hdr.headerRows.length) {
      const headerY = hdr.headerRows[0].y;
      const hh = hdr.headerRows[0].h || 12;
      startIdx = lines.findIndex(ln => ln.y > headerY + hh - 1);
      if (startIdx < 0) startIdx = lines.length;
    }

    for (let k = startIdx; k < lines.length; k++) {
      const ln = lines[k];
      if (looksLikeRepeatedFooter(ln) && i < pages.length - 1) continue;
      allLines.push(ln);
      pageForLine.push(i);
    }
  }

  for (let i = 1; i < pages.length; i++) {
    if (!headersByPage[i] && linesByPage[i]?.length) {
      issues.push({
        code: 'CONTINUATION_NO_HEADER', severity: 'info',
        message: `Page ${i + 1} has content but no header; treated as continuation.`,
      });
    }
  }

  return { allLines, pageForLine, issues };
}

function looksLikeRepeatedFooter(ln: Line): boolean {
  const t = ln.text.toLowerCase();
  return /^page \d+ of \d+/.test(t) || /^continued/.test(t);
}
