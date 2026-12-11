/**
 * auditDiffFormatter.ts
 * ---------------------------------------------------------------------------
 * Split from auditDiffHumanizer.ts (Batch 1). Value formatting + the main
 * humanizeAuditDiff orchestrator.
 * ---------------------------------------------------------------------------
 */
import {
  type HumanizeLookups, TECHNICAL_KEYS, prettyLabel, lookupName,
} from './auditDiffLabels';

export interface RawAuditDiffInput {
  voucherType?: string | null;
  voucherNumber?: string | null;
  voucherDate?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  action?: string | null;
  rowHash?: string | null;
}

export interface HumanDiffRow {
  label: string;
  beforeDisplay: string;
  afterDisplay: string;
  isTechnical: boolean;
  isUnchanged: boolean;
}

export interface HumanizedDiff {
  header: string;
  summary: string;
  rows: HumanDiffRow[];
  visibleChangedCount: number;
  shortHash: string | null;
  action: string;
}

function fmtMoney(paise: number): string {
  const s = paise < 0 ? '-' : '';
  const a = Math.abs(Math.trunc(paise));
  const r = Math.floor(a / 100);
  const p = a % 100;
  return `${s}\u20B9${r.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${p.toString().padStart(2, '0')}`;
}

function fmtQtyMilli(q: number): string {
  const s = q < 0 ? '-' : '';
  const a = Math.abs(Math.trunc(q));
  return `${s}${Math.floor(a / 1000)}.${(a % 1000).toString().padStart(3, '0')}`;
}

function fmtDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const mo = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const mi = parseInt(m[2], 10) - 1;
  if (mi < 0 || mi > 11) return iso;
  return `${parseInt(m[3], 10)}-${mo[mi]}-${m[1]}`;
}

function humanizeValue(k: string, v: unknown, lk: HumanizeLookups): string {
  if (v === null || v === undefined || v === '') return 'Not set';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number') {
    if (k.endsWith('_paise')) return fmtMoney(v);
    if (k.endsWith('_milli')) return fmtQtyMilli(v);
    if (k.endsWith('_percent') || k === 'gst_rate_percent') return `${v}%`;
    return String(v);
  }
  if (typeof v === 'string') {
    if (k === 'ledger_id' || k === 'party_ledger_id') return lookupName(lk, 'ledger', v) ?? v;
    if (k === 'item_id') return lookupName(lk, 'item', v) ?? v;
    if (k === 'group_id') return lookupName(lk, 'group', v) ?? v;
    if (k === 'godown_id') return lookupName(lk, 'godown', v) ?? v;
    if (k === 'unit_id') return lookupName(lk, 'unit', v) ?? v;
    if (k.endsWith('_date') || k === 'date') return fmtDate(v);
    if (k === 'is_cancelled' || k === 'is_optional' || k === 'is_post_dated') return v === '1' ? 'Yes' : v === '0' ? 'No' : v;
    return v;
  }
  try { return JSON.stringify(v); } catch { return String(v); }
}

function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (typeof a === 'object' && typeof b === 'object') {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
  }
  return false;
}

function collectKeys(b?: Record<string, unknown> | null, a?: Record<string, unknown> | null): string[] {
  const s = new Set<string>();
  if (b) for (const k of Object.keys(b)) s.add(k);
  if (a) for (const k of Object.keys(a)) s.add(k);
  return Array.from(s);
}

export function humanizeAuditDiff(input: RawAuditDiffInput, lookups: HumanizeLookups = {}): HumanizedDiff {
  const vt = input.voucherType ?? 'Voucher';
  const vn = input.voucherNumber ? `#${input.voucherNumber}` : '';
  const dp = input.voucherDate ? fmtDate(input.voucherDate) : '';
  const headerPieces = [`${vt} Voucher`];
  if (vn) headerPieces.push(vn);
  if (dp) headerPieces.push(`\u00B7 ${dp}`);
  const header = headerPieces.join(' ');

  const keys = collectKeys(input.before, input.after);
  const rows: HumanDiffRow[] = keys.map((k) => ({
    label: prettyLabel(k),
    beforeDisplay: humanizeValue(k, input.before?.[k], lookups),
    afterDisplay: humanizeValue(k, input.after?.[k], lookups),
    isTechnical: TECHNICAL_KEYS.has(k),
    isUnchanged: isEqual(input.before?.[k], input.after?.[k]),
  }));

  rows.sort((a, b) => {
    const score = (r: HumanDiffRow) => (r.isTechnical ? 2 : r.isUnchanged ? 1 : 0);
    const sa = score(a); const sb = score(b);
    if (sa !== sb) return sa - sb;
    return a.label.localeCompare(b.label);
  });

  const vc = rows.filter((r) => !r.isUnchanged && !r.isTechnical);
  const summary = vc.length === 0
    ? 'No user-visible fields changed.'
    : `${vc.length} field${vc.length === 1 ? '' : 's'} changed: ${vc.map((r) => r.label).slice(0, 4).join(', ')}${vc.length > 4 ? ', \u2026' : ''}.`;

  const rawHash = (input.rowHash ?? '').trim();
  return {
    header, summary, rows, visibleChangedCount: vc.length,
    shortHash: rawHash ? rawHash.slice(0, 12) : null,
    action: (input.action ?? 'Updated').toString(),
  };
}

export function formatShortHash(h: string | null): string {
  return h ? `sha256:${h}\u2026` : '';
}