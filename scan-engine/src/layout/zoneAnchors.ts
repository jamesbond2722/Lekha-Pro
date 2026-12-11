// src/layout/zoneAnchors.ts
// Keyword anchors used to cut a page into zones. DATA first, small helpers after.
// This is NOT the full column dictionary (S6a owns that): only enough words to find where the table starts and ends.
import type { Line } from './lines.ts';

export type ColGroup = 'sno' | 'desc' | 'hsn' | 'qty' | 'unit' | 'rate' | 'disc' | 'taxable' | 'tax' | 'amount' | 'batch';
export const HEADER_WORDS: Record<ColGroup, string[]> = {
  sno: ['sno', 'sl', 'slno', 'srno', 'sr', '#', 'sn'],
  desc: ['description', 'particulars', 'item', 'items', 'product', 'goods', 'details', 'name'],
  hsn: ['hsn', 'sac', 'hsn/sac', 'hsncode'],
  qty: ['qty', 'quantity', 'quan', 'nos'],
  unit: ['unit', 'uom', 'per'],
  rate: ['rate', 'price', 'mrp'],
  disc: ['disc', 'discount', 'disc%'],
  taxable: ['taxable', 'net'],
  tax: ['cgst', 'sgst', 'igst', 'utgst', 'gst', 'tax', 'cess', 'vat'],
  amount: ['amount', 'amt', 'total', 'value'],
  batch: ['batch', 'expiry', 'exp', 'mfg'],
};
export type PartyRole = 'bill_to' | 'ship_to' | 'supplier';
export const PARTY_LABELS: { role: PartyRole; phrase: string[] }[] = [
  { role: 'bill_to', phrase: ['bill', 'to'] }, { role: 'bill_to', phrase: ['billed', 'to'] },
  { role: 'bill_to', phrase: ['buyer'] }, { role: 'bill_to', phrase: ['customer'] },
  { role: 'bill_to', phrase: ['sold', 'to'] }, { role: 'bill_to', phrase: ['invoice', 'to'] },
  { role: 'bill_to', phrase: ['receiver'] },
  { role: 'ship_to', phrase: ['ship', 'to'] }, { role: 'ship_to', phrase: ['shipped', 'to'] },
  { role: 'ship_to', phrase: ['consignee'] }, { role: 'ship_to', phrase: ['delivery', 'at'] },
  { role: 'ship_to', phrase: ['deliver', 'to'] }, { role: 'ship_to', phrase: ['delivery', 'address'] },
  { role: 'supplier', phrase: ['supplier'] }, { role: 'supplier', phrase: ['seller'] },
  { role: 'supplier', phrase: ['sold', 'by'] }, { role: 'supplier', phrase: ['vendor'] },
];
/** A chunk that STARTS with one of these ends the item table. */
export const END_PHRASES: string[][] = [
  ['sub', 'total'], ['subtotal'], ['total'], ['grand', 'total'], ['net', 'payable'], ['taxable'],
  ['amount', 'in', 'words'], ['amount', 'chargeable'], ['rupees'], ['in', 'words'], ['tax', 'summary'],
  ['declaration'], ['bank'], ['terms'], ['e&oe'], ['e', '&', 'oe'], ['we', 'declare'], ['round', 'off'],
  ['registered', 'office'], ['page'], ['subject', 'to'], ['authorised'], ['authorized'],
  ['invoice', 'total'], ['bill', 'total'], ['net', 'total'], ['net', 'amount'], ['amount', 'payable'], ['total', 'payable'],
];
/** Charge and tax rows: they end the table only when printed in the right half of the page (totals labels) or on a thin receipt. */
export const CHARGE_PHRASES: string[][] = [
  ['freight'], ['packing'], ['forwarding'], ['insurance'], ['discount'], ['tcs'], ['rounding'], ['round'], ['rounded'],
  ['cgst'], ['sgst'], ['igst'], ['utgst'], ['cess'], ['less'], ['loading'], ['handling'], ['cash', 'discount'],
];
/** Footer starts (below the totals). */
export const FOOTER_PHRASES: string[][] = [
  ['declaration'], ['bank'], ['terms'], ['e&oe'], ['e', '&', 'oe'], ['we', 'declare'], ['registered', 'office'],
  ['subject', 'to'], ['authorised'], ['authorized'], ['this', 'is', 'a'], ['page'],
];

/** lower-case tokens, punctuation removed except / % # & */
export function tokens(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9/%#&\s]/g, ' ').split(/\s+/).filter((t) => t !== '');
}
const startsWith = (toks: string[], phrase: string[], at = 0): boolean =>
  phrase.every((p, k) => toks[at + k] === p);

export function headerGroups(text: string): Set<ColGroup> {
  const out = new Set<ColGroup>();
  for (const t of tokens(text.replace(/\./g, ''))) {
    for (const g of Object.keys(HEADER_WORDS) as ColGroup[]) if (HEADER_WORDS[g].includes(t)) out.add(g);
  }
  return out;
}
const hasDigitWord = (l: Line): boolean => l.words.some((w) => /[0-9]/.test(w.text));

export interface HeaderFind { start: number; end: number; groups: ColGroup[]; kind: 'item' | 'summary' }

const NON_LATIN_ONLY = (t: string): boolean => !/[A-Za-z]{2,}/.test(t) && /[^\x00-\x7f]/.test(t);

/** Best header window (1 to 3 lines). Extra lines: no digits, close by, and header words or another script only. */
export function findHeaderWindows(lines: Line[], thin: boolean): HeaderFind[] {
  const out: HeaderFind[] = [];
  const minGroups = thin ? 2 : 3;
  for (let s = 0; s < lines.length; s++) {
    if (headerGroups(lines[s]!.text).size === 0) continue;
    let best: HeaderFind | null = null;
    const gs = new Set<ColGroup>();
    for (let e = s; e < Math.min(lines.length, s + 3); e++) {
      const L = lines[e]!;
      if (e > s) {
        const prev = lines[e - 1]!;
        if (hasDigitWord(L) || L.top - prev.bottom > 1.2 * Math.max(L.h, prev.h)) break;
        if (headerGroups(L.text).size === 0 && !NON_LATIN_ONLY(L.text)) break;
      }
      if (e === s && hasDigitWord(L) && headerGroups(L.text).size < 3) break;
      headerGroups(L.text).forEach((g) => gs.add(g));
      const isItem = gs.has('desc') || gs.has('qty') || gs.has('sno');
      if (gs.size >= minGroups && (!best || gs.size >= best.groups.length)) {
        best = { start: s, end: e, groups: [...gs], kind: isItem ? 'item' : 'summary' };
      }
    }
    if (best && (thin ? best.kind === 'item' : true)) out.push(best);
  }
  // a window that lies inside a better one is dropped
  return out.filter((c) => !out.some((o) => o !== c && o.start <= c.start && o.end >= c.end &&
    (o.groups.length > c.groups.length || (o.groups.length === c.groups.length && (o.start < c.start || o.end > c.end)))));
}

export interface LabelHit { role: PartyRole; label: string; lineIndex: number; x: number; wordPos: number }
/** Party labels (Bill To, Ship To, ...). 'Customer Copy' and "Buyer's order" are not labels. */
export function findPartyLabels(lines: Line[]): LabelHit[] {
  const hits: LabelHit[] = [];
  for (const L of lines) {
    const toks = L.words.map((w) => tokens(w.text).join(' '));
    for (let i = 0; i < toks.length; i++) {
      for (const pl of PARTY_LABELS) {
        if (!pl.phrase.every((p, k) => toks[i + k] === p)) continue;
        const next = toks[i + pl.phrase.length] ?? '';
        if (next === 'copy' || next === 'order' || next === 'po' || next === 'ref') continue;
        hits.push({ role: pl.role, label: pl.phrase.join(' '), lineIndex: L.index, x: L.words[i]!.x, wordPos: i });
        i += pl.phrase.length - 1; break;
      }
    }
  }
  return hits;
}

const chunkStarts = (L: Line, phrases: string[][]): boolean =>
  L.chunks.some((c) => { const t = tokens(c.text); return phrases.some((p) => startsWith(t, p)); });
/** pageW = page width (0 = unknown: the charge rule is then skipped). */
export function isEndLine(L: Line, pageW = 0, thin = false): boolean {
  if (chunkStarts(L, END_PHRASES)) return true;
  if (pageW <= 0) return false;
  return L.chunks.some((c) => (thin || c.x > 0.45 * pageW) && CHARGE_PHRASES.some((p) => startsWith(tokens(c.text), p)));
}
export const isFooterLine = (L: Line): boolean => chunkStarts(L, FOOTER_PHRASES);
