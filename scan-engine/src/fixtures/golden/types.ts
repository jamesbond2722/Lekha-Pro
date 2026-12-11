// src/fixtures/golden/types.ts
// The shape of one golden case. Page numbers are OcrPage.index values (0-based), ranges are inclusive.
import type { CompanyContext, DocKind, OcrDocument } from '../../core/types.ts';
import type { BillTruth } from '../spec.ts';

/** ready = every field right and the checks pass. needs_attention = the damage or the rule must be caught (never 'ready' and wrong).
 *  blocked = the entry must not be made (duplicate, locked period, unsupported). refuse = not a purchase document (A5, A7). */
export type Outcome = 'ready' | 'needs_attention' | 'blocked' | 'refuse';
export type Tier = 'clean' | 'light' | 'bad';

export interface GoldenTruth {
  /** The invoices the engine must find, in page order. Empty for documents that must be refused or ignored. */
  invoices: BillTruth[];
  /** Page range of each invoice (same order as invoices). */
  invoicePages: [number, number][];
  /** Pages the engine must list in ignoredPages. */
  ignoredPages: { page: number; reason: string }[];
  /** The kind the engine must recognise when the whole document is refused (A5, A7), else null. */
  refusedKind: DocKind | null;
}

export interface GoldenCase {
  id: string; tier: Tier;
  /** Coverage IDs from the kit (A1 ... G11). Damage tags (F3, D5 ...) are included. */
  tags: string[];
  title: string;
  doc: OcrDocument; truth: GoldenTruth; company: CompanyContext;
  expectedOutcome: Outcome;
  /** Statuses that do NOT count as a failure. A 'ready' answer is only acceptable when every money field equals the truth. */
  acceptableOutcomes: Outcome[];
  /** Words for rules the engine must flag (a later session maps them to Issue codes). See STATE.md for the list. */
  expectedFlags: string[];
  /** Truth fields the printed bill does NOT show (compare nothing there). Example: 'lines.cessPaise'. */
  notPrinted: string[];
  /** What was done to the clean document (noise steps), empty for clean cases. */
  damage: string[];
  expectedMatch?: { supplierLedgerId: string };
  note: string;
}

/** What a special-case builder returns (before the golden set adds id, tier and damage). */
export interface SpecialBuild {
  doc: OcrDocument; truth: GoldenTruth; company: CompanyContext;
  tags: string[]; title: string; flags: string[]; notPrinted: string[]; note: string;
  outcome: Outcome; acceptable: Outcome[];
  expectedMatch?: { supplierLedgerId: string };
}
