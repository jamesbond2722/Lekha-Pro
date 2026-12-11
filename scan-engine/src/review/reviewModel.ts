// path: src/review/reviewModel.ts
import type { ScanInvoice, PurchaseVoucherDraft, Issue, BBox, Field } from '../core/types';
import { explain, type ExplainLine } from '../explain';

export type ReviewPriority = 'block' | 'conflict' | 'repaired' | 'low' | 'info';

export interface ReviewItem {
  id: string;
  label: string;
  priority: ReviewPriority;
  field?: string;
  currentValue: string;
  originalText?: string;
  where?: BBox;
  alternatives?: { value: string; confidence: number }[];
  issueText: string;
  confirmed: boolean;
  editable: boolean;
}

export interface ReviewModel {
  invoiceId: string;
  items: ReviewItem[];
  canConfirmAndPost: boolean;
  blockCount: number;
  attentionCount: number;
  totalsView: {
    grandTotalPaise: number | null;
    grandTotalWords: string;
    grandTotalDigits: string;
  };
  keyboardOrder: string[];
}

const MONEY_FIELDS: { key: keyof ScanInvoice['totals']; label: string }[] = [
  { key: 'taxableTotal', label: 'Taxable total' },
  { key: 'cgst', label: 'CGST' },
  { key: 'sgst', label: 'SGST' },
  { key: 'igst', label: 'IGST' },
  { key: 'cess', label: 'Cess' },
  { key: 'roundOff', label: 'Round off' },
  { key: 'grandTotal', label: 'Grand total' },
  { key: 'amountInWords', label: 'Amount in words' },
];

export function buildReviewModel(invoice: ScanInvoice, draft: PurchaseVoucherDraft | null): ReviewModel {
  const items: ReviewItem[] = [];

  for (const issue of invoice.issues) {
    items.push({
      id: 'issue:' + issue.code + ':' + (issue.field ?? ''),
      label: issue.field ?? issue.code,
      priority: priorityFromSeverity(issue.severity),
      field: issue.field,
      currentValue: '',
      issueText: issue.message,
      confirmed: false,
      editable: issue.severity !== 'info',
    });
  }

  for (const mf of MONEY_FIELDS) {
    const field = invoice.totals[mf.key] as Field<number> | undefined;
    if (!field) continue;
    const p = priorityFromField(field);
    if (!p) continue;
    items.push({
      id: 'totals:' + mf.key,
      label: mf.label,
      priority: p,
      field: String(mf.key),
      currentValue: field.value === null ? '(missing)' : formatPaise(field.value),
      originalText: field.raw,
      where: field.where,
      alternatives: field.alternatives?.map(a => ({ value: formatPaise(a.value), confidence: a.confidence })),
      issueText: statusMessage(field),
      confirmed: false,
      editable: true,
    });
  }

  for (const line of invoice.lines) {
    for (const field of ['qtyMilli', 'ratePaise', 'taxableValuePaise', 'amountPaise'] as const) {
      const f = line[field] as Field<number>;
      const p = priorityFromField(f);
      if (!p) continue;
      items.push({
        id: `line${line.lineNo}.${field}`,
        label: `Line ${line.lineNo} ${field}`,
        priority: p,
        field: `line${line.lineNo}.${field}`,
        currentValue: f.value === null ? '(missing)' : String(f.value),
        originalText: f.raw,
        where: f.where,
        issueText: statusMessage(f),
        confirmed: false,
        editable: true,
      });
    }
  }

  items.sort(byPriority);

  const blockCount = items.filter(i => i.priority === 'block').length;
  const attentionCount = items.filter(i => i.priority !== 'info').length;

  const draftBlocks = draft?.blockedBy.filter(b => b.severity === 'block') ?? [];
  const unconfirmedAttention = items.some(i => i.priority !== 'info' && !i.confirmed);
  const canConfirmAndPost = blockCount === 0 && draftBlocks.length === 0
    && !unconfirmedAttention
    && invoice.totals.grandTotal.status !== 'conflict'
    && invoice.totals.amountInWords.status !== 'conflict';

  const grand = invoice.totals.grandTotal.value;
  const grandWords = invoice.totals.amountInWords.value !== null
    ? paiseToWords(invoice.totals.amountInWords.value)
    : '(words missing)';

  const keyboardOrder = items.filter(i => i.priority !== 'info').map(i => i.id);

  return {
    invoiceId: invoice.id,
    items,
    canConfirmAndPost,
    blockCount,
    attentionCount,
    totalsView: {
      grandTotalPaise: grand,
      grandTotalWords: grandWords,
      grandTotalDigits: grand !== null ? formatPaise(grand) : '(missing)',
    },
    keyboardOrder,
  };
}

export function explainAll(invoice: ScanInvoice): ExplainLine[] {
  return explain(invoice);
}

function priorityFromSeverity(s: Issue['severity']): ReviewPriority {
  if (s === 'block') return 'block';
  if (s === 'warn') return 'low';
  return 'info';
}

function priorityFromField(f: Field<number>): ReviewPriority | null {
  if (f.status === 'conflict') return 'conflict';
  if (f.status === 'repaired') return 'repaired';
  if (f.status === 'low') return 'low';
  if (f.status === 'missing') return 'low';
  return null;
}

function statusMessage(f: Field<number>): string {
  switch (f.status) {
    case 'conflict': return 'Two readings; please pick the correct one.';
    case 'low': return 'Low confidence; please confirm.';
    case 'missing': return 'Missing; please type it.';
    case 'repaired': return 'Auto-corrected; please confirm.';
    default: return '';
  }
}

function byPriority(a: ReviewItem, b: ReviewItem): number {
  const rank: Record<ReviewPriority, number> = { block: 0, conflict: 1, repaired: 2, low: 3, info: 4 };
  return rank[a.priority] - rank[b.priority];
}

function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rs = Math.floor(abs / 100);
  const p = abs % 100;
  const grouped = groupIndian(rs);
  return `${sign}${grouped}.${String(p).padStart(2, '0')}`;
}

function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
}

function paiseToWords(paise: number): string {
  const rupees = Math.floor(Math.abs(paise) / 100);
  const p = Math.abs(paise) % 100;
  return `Rupees ${groupIndian(rupees)}${p ? ' and ' + String(p).padStart(2, '0') + ' Paise' : ''} Only`;
}

export function applyEdit(
  invoice: ScanInvoice,
  itemId: string,
  newValue: number | null,
): ScanInvoice {
  const next: ScanInvoice = JSON.parse(JSON.stringify(invoice));
  if (itemId.startsWith('totals:')) {
    const key = itemId.slice('totals:'.length) as keyof ScanInvoice['totals'];
    (next.totals as any)[key] = { ...((next.totals as any)[key] ?? {}), value: newValue, status: 'ok' };
    return next;
  }
  const m = itemId.match(/^line(\d+)\.(\w+)$/);
  if (m) {
    const lineNo = parseInt(m[1], 10);
    const field = m[2];
    const line = next.lines.find(l => l.lineNo === lineNo);
    if (line) (line as any)[field] = { ...((line as any)[field] ?? {}), value: newValue, status: 'ok' };
  }
  return next;
}

export function markConfirmed(model: ReviewModel, itemId: string): ReviewModel {
  const next: ReviewModel = { ...model, items: model.items.map(i => i.id === itemId ? { ...i, confirmed: true } : i) };
  const hasUnconfirmed = next.items.some(i => i.priority !== 'info' && !i.confirmed);
  next.canConfirmAndPost = model.blockCount === 0 && !hasUnconfirmed;
  return next;
}

export function nextUnconfirmed(model: ReviewModel, fromId?: string): string | null {
  const start = fromId ? model.keyboardOrder.indexOf(fromId) + 1 : 0;
  for (let i = start; i < model.keyboardOrder.length; i++) {
    const it = model.items.find(x => x.id === model.keyboardOrder[i]);
    if (it && !it.confirmed) return it.id;
  }
  return null;
}
