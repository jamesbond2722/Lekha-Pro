// src/extract/parties.ts
// Supplier (header block), buyer (Bill To) and consignee (Ship To) kept apart (E3). Labels decide first; our own GSTIN second (E1).
import type { CompanyContext, Issue, OcrPage, Party, Word } from '../core/types.ts';
import { layoutLines, type Line } from '../layout/lines.ts';
import type { PageZones, PartyZone } from '../layout/zones.ts';
import { cleanId, gstinValid, repairGstin } from './gstBasics.ts';
import { issue, mk, missingField } from './fieldUtil.ts';
import { scanLines, usedWords } from './labelScan.ts';
import { findGstin, isTitleLine, parseBlock } from './partyBlock.ts';
import { normTok } from './labelScan.ts';

export interface PartiesResult { supplier: Party; buyer: Party; consignee: Party | null; issues: Issue[]; ourGstinSeen: boolean }
const emptyParty = (): Party => ({ name: missingField<string>(), gstin: missingField<string>(), pan: missingField<string>(), stateCode: missingField<string>() });
const fakePage = (words: Word[], index: number): OcrPage => ({ index, width: 0, height: 0, words });

/** Drops the label words (e.g. 'Billed To :') from the start of a party block. */
function blockLines(z: PartyZone, index: number): Line[] {
  const lines = layoutLines(fakePage(z.words, index), { dropWatermark: false }).lines;
  if (lines.length === 0) return lines;
  const first = lines[0] as Line;
  const label = z.label.toLowerCase().split(/\s+/).filter(Boolean);
  let drop = 0, k = 0;
  while (drop < first.words.length && k < label.length) {
    const n = normTok((first.words[drop] as Word).text);
    if (n === '') { drop++; continue; }
    if (n === label[k] || n.startsWith(label[k] as string)) k++; else break;
    drop++;
  }
  while (drop < first.words.length && ['', 'm/s', 'messrs'].includes(normTok((first.words[drop] as Word).text))) drop++;
  const kept = first.words.slice(drop);
  const out = [...lines];
  if (kept.length === 0) out.shift(); else out[0] = { ...first, words: kept, wordIndex: first.wordIndex.slice(drop), text: kept.map((w) => w.text).join(' ') };
  return out;
}

/** A 'Sold By:' zone can hold only its label (the zone ends at the next label word, even inside a name such as 'REAL SELLER LLP'): then read down to the next block. */
function explicitSupplierLines(zones: PageZones, z: PartyZone, index: number): Line[] {
  const own = blockLines(z, index);
  if (own.length > 0) return own;
  const stops = [...zones.partyBlocks.filter((p) => p.role !== 'supplier').map((p) => p.lineStart), zones.itemTable ? zones.itemTable.lineStart : zones.lines.length].filter((v) => v > z.lineStart);
  const end = Math.min(...stops, zones.lines.length);
  return blockLines({ ...z, words: zones.lines.slice(z.lineStart, end).flatMap((L) => L.words) }, index);
}

function supplierLines(zones: PageZones, index: number): Line[] {
  const hz = zones.header;
  if (!hz) return [];
  const lines = layoutLines(fakePage(hz.words, index)).lines;
  const used = new Set<Word>();
  for (const m of scanLines(lines)) {
    if (m.kind === 'gstin' || m.kind === 'pan') continue;
    usedWords(m).forEach((w) => used.add(w));
  }
  const out: Line[] = [];
  for (const L of lines) {
    const words = L.words.filter((w) => !used.has(w));
    if (words.length === 0) continue;
    const text = words.map((w) => w.text).join(' ');
    if (isTitleLine(text)) continue;
    out.push({ ...L, words, wordIndex: L.wordIndex.filter((_, i) => !used.has(L.words[i] as Word)), text });
  }
  return out;
}

/** Finds the party GSTINs of the whole page (for rule E1 when blocks are not labelled). */
function pageGstins(zones: PageZones): string[] {
  const found: string[] = [];
  for (const L of zones.lines) for (const w of L.words) {
    const c = cleanId(w.text);
    if (c.length === 15) { const v = gstinValid(c) ? c : repairGstin(c); if (v) found.push(v); }
  }
  return found;
}

export function extractParties(zones: PageZones, company: CompanyContext | null): PartiesResult {
  const issues: Issue[] = [];
  const ix = zones.page;
  const roleOf = (r: PartyZone['role']): PartyZone | undefined => zones.partyBlocks.find((p) => p.role === r);
  // supplier: an explicit 'Supplier / Sold By' block, else the header block
  const supZone = roleOf('supplier');
  const supLines = supZone ? explicitSupplierLines(zones, supZone, ix) : supplierLines(zones, ix);
  const sup = parseBlock(supLines, ix, 'supplier');
  issues.push(...sup.issues);
  const billZone = roleOf('bill_to');
  const shipZone = roleOf('ship_to');
  let buyerParsed = billZone ? parseBlock(blockLines(billZone, ix), ix, 'buyer') : null;
  const shipParsed = shipZone ? parseBlock(blockLines(shipZone, ix), ix, 'consignee') : null;
  if (buyerParsed) issues.push(...buyerParsed.issues);
  if (shipParsed) issues.push(...shipParsed.issues);

  const all = pageGstins(zones);
  const ours = company?.gstin ? cleanId(company.gstin) : '';
  const ourGstinSeen = !!ours && all.includes(ours);
  let buyer = buyerParsed ? buyerParsed.party : emptyParty();
  let supplier = sup.party;

  // E1: no buyer block: if our GSTIN is on the page, it is the buyer
  if (!buyerParsed && ourGstinSeen && supplier.gstin.value !== ours) {
    buyer = { ...emptyParty(), gstin: mk(ours, 0.75, 'ok', { raw: ours }) };
    issues.push(issue('BUYER_BLOCK_MISSING', 'info', 'No Bill To block; our GSTIN was found on the page and taken as the buyer', 'buyer'));
  } else if (!buyerParsed) {
    issues.push(issue('BUYER_BLOCK_MISSING', 'info', 'No Bill To / Buyer block was found', 'buyer'));
  }
  // E4: supplier without GSTIN
  if (supplier.gstin.status === 'missing') issues.push(issue('SUPPLIER_UNREGISTERED', 'warn', 'The supplier has no GSTIN on the bill (unregistered, or not read)', 'supplier.gstin'));
  if (supplier.name.status === 'missing') issues.push(issue('SUPPLIER_NAME_MISSING', 'block', 'The supplier name was not found', 'supplier.name'));
  // E1 / E2: who is us
  if (ours) {
    if (supplier.gstin.value === ours) issues.push(issue('SUPPLIER_IS_US', 'warn', 'Our own GSTIN is the supplier: this looks like a sale, not a purchase', 'supplier.gstin'));
    else if (!ourGstinSeen) issues.push(issue('BUYER_NOT_US', 'warn', 'Our GSTIN is not on this bill', 'buyer.gstin'));
    else if (buyer.gstin.value && buyer.gstin.value !== ours) issues.push(issue('BUYER_NOT_US', 'warn', 'The buyer GSTIN is not ours', 'buyer.gstin'));
  }
  return { supplier, buyer, consignee: shipParsed ? shipParsed.party : null, issues, ourGstinSeen };
}
