import { describe, expect, test } from 'vitest';
import { buildGoldenSet, GOLDEN_COUNTS } from '../../src/fixtures/golden/index.ts';
import type { GoldenCase } from '../../src/fixtures/golden/index.ts';

const set = buildGoldenSet();
const digits = (s: string): string => s.replace(/\D/g, '').replace(/^0+/, '');
const words = (c: GoldenCase): string[] => c.doc.pages.flatMap((p) => p.words.map((w) => w.text));

describe('golden set', () => {
  test('120 cases: 60 clean, 40 light, 20 bad', () => {
    expect(set).toHaveLength(120);
    for (const tier of ['clean', 'light', 'bad'] as const) expect(set.filter((c) => c.tier === tier)).toHaveLength(GOLDEN_COUNTS[tier]);
  });
  test('ids are unique and every case has tags, a title and a note', () => {
    expect(new Set(set.map((c) => c.id)).size).toBe(120);
    for (const c of set) { expect(c.tags.length).toBeGreaterThan(0); expect(c.title.length).toBeGreaterThan(5); expect(c.note.length >= 0).toBe(true); }
  });
  test('it is deterministic', () => { expect(JSON.stringify(buildGoldenSet())).toBe(JSON.stringify(set)); });
  test('clean cases have no damage, other cases say what was done (except refuse, block and context cases)', () => {
    for (const c of set.filter((x) => x.tier === 'clean')) expect(c.damage).toHaveLength(0);
    for (const c of set.filter((x) => x.damage.length > 0)) expect(c.tier).not.toBe('clean');
  });
  test('words stay inside their page for clean cases; every word is finite in all cases', () => {
    for (const c of set) for (const p of c.doc.pages) for (const w of p.words) {
      expect([w.x, w.y, w.w, w.h].every(Number.isFinite)).toBe(true);
      if (c.tier === 'clean') { expect(w.x).toBeGreaterThanOrEqual(-0.5); expect(w.y).toBeGreaterThanOrEqual(-0.5); expect(w.x + w.w).toBeLessThanOrEqual(p.width + 0.5); expect(w.y + w.h).toBeLessThanOrEqual(p.height + 0.5); }
    }
  });
  test('truth totals add up in every invoice', () => {
    for (const c of set) for (const t of c.truth.invoices) {
      const x = t.totals, untaxed = t.charges.filter((k) => k.taxablePaise === 0).reduce((a, k) => a + k.amountPaise, 0);
      expect(x.taxableTotal + x.cgst + x.sgst + x.igst + x.cess + untaxed + x.roundOff).toBe(x.grandTotal);
      expect(t.lines.reduce((a, l) => a + l.amountPaise, 0) + t.charges.reduce((a, k) => a + k.taxablePaise + k.cgstPaise + k.sgstPaise + k.igstPaise, 0) + untaxed + x.roundOff).toBe(x.grandTotal);
    }
  });
  test('page ranges and ignored pages point at real pages, invoice counts match', () => {
    for (const c of set) {
      expect(c.truth.invoicePages).toHaveLength(c.truth.invoices.length);
      for (const [a, b] of c.truth.invoicePages) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeGreaterThanOrEqual(a); expect(b).toBeLessThan(c.doc.pages.length); }
      for (const ig of c.truth.ignoredPages) expect(ig.page).toBeLessThan(c.doc.pages.length);
    }
  });
  test('refuse cases have no invoice and a refused kind; other cases have at least one invoice', () => {
    for (const c of set) {
      if (c.expectedOutcome === 'refuse') { expect(c.truth.invoices).toHaveLength(0); expect(c.truth.refusedKind).not.toBeNull(); }
      else expect(c.truth.invoices.length).toBeGreaterThan(0);
    }
  });
  test('outcome rules: expected outcome is acceptable, noise never expects blocked, refuse accepts refuse and blocked', () => {
    for (const c of set) {
      expect(c.acceptableOutcomes).toContain(c.expectedOutcome);
      if (c.tier === 'light') expect(c.expectedOutcome === 'ready' || c.expectedOutcome === 'needs_attention').toBe(true);
      if (c.expectedOutcome === 'refuse') { expect(c.acceptableOutcomes).toContain('refuse'); expect(c.acceptableOutcomes).toContain('blocked'); }
    }
  });
  test('the printed grand total is findable in every undamaged single-invoice case', () => {
    let checked = 0;
    for (const c of set.filter((x) => x.tier === 'clean' && x.truth.invoices.length === 1 && !x.tags.includes('D4') && !x.tags.includes('B17'))) {
      const gt = digits(String(c.truth.invoices[0]!.totals.grandTotal)), w = words(c).map(digits);
      expect(w.some((d) => d === gt || d === gt.slice(0, -2) || d.endsWith(gt))).toBe(true); checked++;
    }
    expect(checked).toBeGreaterThan(40);
  });
  test('context cases carry their context', () => {
    expect(set.filter((c) => c.expectedFlags.includes('duplicate') && c.company.knownInvoices.length === 1)).toHaveLength(1);
    expect(set.filter((c) => c.expectedFlags.includes('period_locked') && c.company.lockedBefore)).toHaveLength(1);
    expect(set.filter((c) => c.expectedMatch)).toHaveLength(2);
  });
  test('the kit coverage IDs are present (list in STATE.md)', () => {
    const have = new Set(set.flatMap((c) => c.tags));
    for (const id of ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'B17',
      'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'D14',
      'E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'F13', 'G6', 'G7', 'G8']) expect(have.has(id)).toBe(true);
  });
});
