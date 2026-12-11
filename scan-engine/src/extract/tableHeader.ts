// path: src/extract/tableHeader.ts
import type { OcrPage, Issue, SupplierTemplate } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import { COLUMN_DICTIONARY, type ColumnType } from './columnDictionary';
import { classifyHeaderWord, mergeTwoLineHeaders, POS_TOLERANCE } from './tableHeaderHelpers';

export { POS_TOLERANCE };

export interface DetectedColumn {
  type: ColumnType;
  xStart: number;
  xEnd: number;
  confidence: number;
  headerText: string;
}

export interface TableHeaderResult {
  headerRows: Line[];
  columns: DetectedColumn[];
  missingColumns: ColumnType[];
  confidence: number;
  issues: Issue[];
}

const ALL_TYPES: ColumnType[] = COLUMN_DICTIONARY.map(d => d.type);

export function findTableHeader(
  page: OcrPage,
  zones: PageZones,
  template?: SupplierTemplate,
): TableHeaderResult {
  const issues: Issue[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.lines ?? anyZones.itemTable?.lines ?? [];
  const itemZone: { top: number; bottom: number } | undefined = anyZones.itemTable;

  if (!lines.length) return notFound(issues, 'no lines available from zones');

  const scored = lines
    .map((ln, idx) => ({ ln, idx, score: scoreLine(ln, itemZone) }))
    .filter(c => c.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!scored.length || scored[0].score < 2) return notFound(issues, 'no plausible header row');

  const top = scored[0];
  let headerRows: Line[] = [top.ln];

  const prev = top.idx > 0 ? lines[top.idx - 1] : undefined;
  if (prev && /\b(cgst|sgst|igst|utgst|gst|tax)\b/i.test(prev.text) && Math.abs(top.ln.y - prev.y) < top.ln.h * 2.5) {
    headerRows = [mergeTwoLineHeaders(prev, headerRows[0])];
  }

  const next = lines[top.idx + 1];
  if (next && (scoreLine(next, itemZone) >= 2 || /\b(amt|amount|rate|%)\b/i.test(next.text)) && Math.abs(top.ln.y - next.y) < top.ln.h * 3.5) {
    let merged = mergeTwoLineHeaders(headerRows[0], next);
    const next2 = lines[top.idx + 2];
    if (next2 && (scoreLine(next2, itemZone) >= 2 || /\b(amt|amount|rate|%)\b/i.test(next2.text)) && Math.abs(next.y - next2.y) < top.ln.h * 2.5) {
      merged = mergeTwoLineHeaders(merged, next2);
    }
    headerRows = [merged];
  }

  const flat = headerRows[0];
  const columns: DetectedColumn[] = [];
  const seen = new Map<ColumnType, DetectedColumn>();

  for (const w of flat.words) {
    const { type, score } = classifyHeaderWord(w.text);
    if (!type || score < 50) continue;
    const col: DetectedColumn = {
      type, xStart: w.x, xEnd: w.x + w.w, confidence: score / 100, headerText: w.text,
    };
    const prev = seen.get(type);
    if (prev && Math.abs(prev.xStart - col.xStart) < POS_TOLERANCE) continue;
    if (prev) {
      issues.push({
        code: 'AMBIGUOUS_COLUMN', severity: 'warn', field: type,
        message: `Two columns matched "${type}" ("${prev.headerText}" and "${col.headerText}"). Both kept; S6b must disambiguate by parent header.`,
      });
    }
    seen.set(type, col);
    columns.push(col);
  }

  columns.sort((a, b) => a.xStart - b.xStart);

  const foundTypes = new Set(columns.map(c => c.type));
  const missingColumns = ALL_TYPES.filter(t => !foundTypes.has(t));

  if (template?.columnOrder?.length) {
    const tmplTypes: ColumnType[] = [];
    for (const x of template.columnOrder) {
      const def = COLUMN_DICTIONARY.find(d => d.type === x);
      if (def) tmplTypes.push(def.type);
    }
    const matched = tmplTypes.filter(t => foundTypes.has(t)).length;
    const contradiction = tmplTypes.find(t => !foundTypes.has(t));
    if (matched >= Math.ceil(tmplTypes.length / 2) && contradiction) {
      issues.push({
        code: 'TEMPLATE_CONFLICT', severity: 'info',
        message: 'Supplier template column order disagrees with the header words on the page. Header words win.',
      });
    }
  }

  const inZone = itemZone ? top.ln.y >= itemZone.top - 10 && top.ln.y <= itemZone.bottom + 10 : true;
  let confidence = columns.length >= 5 ? 1 : columns.length / 5;
  if (!inZone) confidence *= 0.7;
  if (headerRows.length > 1) confidence *= 0.95;

  return { headerRows, columns, missingColumns, confidence, issues };
}

function scoreLine(ln: Line, zone?: { top: number; bottom: number }): number {
  let score = 0;
  for (const w of ln.words) {
    const { type } = classifyHeaderWord(w.text);
    if (type) score++;
  }
  if (zone && ln.y >= zone.top - 10 && ln.y <= zone.bottom + 10) score += 0.5;
  return score;
}

function notFound(issues: Issue[], why: string): TableHeaderResult {
  issues.push({
    code: 'TABLE_HEADER_NOT_FOUND', severity: 'block',
    message: `Could not find an item-table header (${why}).`,
  });
  return { headerRows: [], columns: [], missingColumns: ALL_TYPES, confidence: 0, issues };
}
