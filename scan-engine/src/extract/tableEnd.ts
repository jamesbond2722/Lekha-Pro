// path: src/extract/tableEnd.ts
import type { OcrPage, Issue } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import type { TableHeaderResult } from './tableHeader';

const END_MARKERS: string[] = [
  'grand total', 'total', 'sub total', 'subtotal',
  'amount in words', 'in words',
  'tax summary', 'hsn summary', 'hsn wise', 'rate wise summary',
  'declaration', 'bank details', 'terms & conditions',
  'authorised signatory', 'prepared by', 'checked by',
];

const TOTALS_MARKERS = new Set(['grand total', 'total', 'sub total', 'subtotal']);

export interface TableEndResult {
  endLineIndex: number;
  reason: string;
  issues: Issue[];
}

export function findTableEnd(
  _page: OcrPage,
  header: TableHeaderResult,
  zones: PageZones,
): TableEndResult {
  const issues: Issue[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.lines ?? anyZones.itemTable?.lines ?? [];
  const totalsZone: { top: number } | undefined = anyZones.totalsBlock;

  if (!header.headerRows.length || !lines.length) {
    return { endLineIndex: lines.length, reason: 'no_header', issues };
  }

  const headerY = header.headerRows[0].y;
  const after: { ln: Line; idx: number }[] = lines
    .map((ln, idx) => ({ ln, idx }))
    .filter(x => x.ln.y > headerY + 1);

  for (let i = 0; i < after.length; i++) {
    const { ln, idx } = after[i];
    const norm = ln.text.toLowerCase().replace(/\s+/g, ' ').trim();
    const hit = END_MARKERS.find(m => matchesMarker(norm, m));
    if (!hit) continue;

    if (TOTALS_MARKERS.has(hit) && hasMoreItemsBelow(after, i + 1, header)) continue;

    if (TOTALS_MARKERS.has(hit)) {
      return { endLineIndex: idx, reason: 'totals_block', issues };
    }
    return { endLineIndex: idx, reason: 'end_marker:' + hit, issues };
  }

  if (totalsZone) {
    const beforeTotals = after.find(x => x.ln.y >= totalsZone.top - 2);
    if (beforeTotals && beforeTotals.idx < lines.length) {
      issues.push({
        code: 'TABLE_END_VS_ZONE', severity: 'info',
        message: 'Totals block starts before a detected end marker. Using earlier boundary.',
      });
      return { endLineIndex: beforeTotals.idx, reason: 'totals_zone_earlier', issues };
    }
  }

  return { endLineIndex: lines.length, reason: 'page_end', issues };
}

function matchesMarker(normLine: string, marker: string): boolean {
  if (normLine === marker) return true;
  if (normLine.startsWith(marker + ' ')) return true;
  if (normLine.endsWith(' ' + marker)) return true;
  if (normLine.includes(' ' + marker + ' ')) return true;
  return false;
}

function hasMoreItemsBelow(
  after: { ln: Line; idx: number }[],
  start: number,
  header: TableHeaderResult,
): boolean {
  let numericish = 0;
  for (let i = start; i < after.length && numericish < 2; i++) {
    const t = after[i].ln.text;
    if (!/\d/.test(t)) continue;
    const hasEnd = END_MARKERS.some(m => t.toLowerCase().includes(m));
    if (hasEnd) continue;
    const colHits = header.columns.filter(c => {
      const word = after[i].ln.words.find(w =>
        w.x + w.w >= c.xStart - 4 && w.x <= c.xEnd + 4);
      return !!word;
    }).length;
    if (colHits >= 2) numericish++;
  }
  return numericish >= 1;
}
