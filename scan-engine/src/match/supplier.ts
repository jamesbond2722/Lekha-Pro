// path: src/match/supplier.ts
import type { LedgerRef, Party, Issue } from '../core/types';
import { normalizeCompanyName } from '../core/text';
import { bestMatches, tokenSetRatio } from '../core/fuzzy';
import { validateGstin } from '../gst/gstin';
import { panFromGstin } from '../gst/pan';

export interface SupplierCandidate {
  ledgerId: string;
  ledgerName: string;
  score: number;
  reason: 'gstin' | 'pan_branch' | 'name_state' | 'name_fuzzy';
}

export interface SupplierMatchResult {
  best: SupplierCandidate | null;
  candidates: SupplierCandidate[];
  needsChoice: boolean;
  createNew?: { name: string; gstin?: string; stateCode?: string; groupName: string };
  issues: Issue[];
}

export function matchSupplier(party: Party, ledgers: LedgerRef[]): SupplierMatchResult {
  const issues: Issue[] = [];
  const partyGstin = party.gstin.value?.toUpperCase() ?? null;
  const partyPan = partyGstin ? panFromGstin(partyGstin) : (party.pan.value?.toUpperCase() ?? null);
  const partyState = party.stateCode.value ?? null;
  const partyName = normalizeCompanyName(party.name.value ?? '');

  const candidates: SupplierCandidate[] = [];

  if (partyGstin && validateGstin(partyGstin).valid) {
    for (const l of ledgers) {
      if (!l.gstin) continue;
      if (l.gstin.toUpperCase() === partyGstin) {
        candidates.push({ ledgerId: l.id, ledgerName: l.name, score: 100, reason: 'gstin' });
      }
    }
  }

  if (!candidates.length && partyPan) {
    for (const l of ledgers) {
      const lPan = l.pan?.toUpperCase() ?? (l.gstin ? panFromGstin(l.gstin) : null);
      if (lPan && lPan === partyPan) {
        const sameState = partyState && l.stateCode === partyState;
        candidates.push({
          ledgerId: l.id, ledgerName: l.name,
          score: sameState ? 85 : 70,
          reason: 'pan_branch',
        });
      }
    }
  }

  if (!candidates.length && partyName) {
    for (const l of ledgers) {
      const ledgerNorm = normalizeCompanyName(l.name);
      if (partyState && l.stateCode && l.stateCode !== partyState) continue;
      const exact = ledgerNorm === partyName;
      const ts = tokenSetRatio(partyName, ledgerNorm);
      if (exact) candidates.push({ ledgerId: l.id, ledgerName: l.name, score: 92, reason: 'name_state' });
      else if (ts >= 80) candidates.push({ ledgerId: l.id, ledgerName: l.name, score: ts, reason: 'name_state' });
    }
  }

  if (!candidates.length && partyName) {
    const fuzzy = bestMatches(partyName, ledgers.map(l => normalizeCompanyName(l.name)), { top: 5, minScore: 70 });
    for (const m of fuzzy) {
      const l = ledgers.find(x => normalizeCompanyName(x.name) === m.candidate);
      if (l) candidates.push({ ledgerId: l.id, ledgerName: l.name, score: m.score, reason: 'name_fuzzy' });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0] ?? null;
  const second = candidates[1];
  const needsChoice = !top || (second !== undefined && (top.score - second.score) <= 5);

  if (!top) {
    const suggestion = {
      name: party.name.value ?? '(unknown)',
      gstin: partyGstin ?? undefined,
      stateCode: partyState ?? undefined,
      groupName: 'Sundry Creditors',
    };
    issues.push({
      code: 'SUPPLIER_NOT_FOUND', severity: 'warn',
      message: `Supplier not found; suggest creating "${suggestion.name}" in Sundry Creditors.`,
    });
    return { best: null, candidates: [], needsChoice: false, createNew: suggestion, issues };
  }

  if (needsChoice) {
    issues.push({
      code: 'SUPPLIER_AMBIGUOUS', severity: 'block',
      message: `Multiple supplier matches within 5 points: ${candidates.slice(0, 3).map(c => c.ledgerName).join(' / ')}`,
    });
  }

  return { best: top, candidates: candidates.slice(0, 5), needsChoice, issues };
}
