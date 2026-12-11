// path: src/match/ledgers.ts
import type { LedgerRef, ScanLine, Issue, Bp } from '../core/types';
import { tokenSetRatio } from '../core/fuzzy';
import { normalizeCompanyName } from '../core/text';

export interface LedgerSuggestion {
  ledgerId?: string;
  ledgerName: string;
  side: 'Dr' | 'Cr';
  suggested: boolean;
  note?: string;
}

export interface LedgerSuggestionsResult {
  stockOrPurchase: LedgerSuggestion | null;
  inputTax: LedgerSuggestion[];
  issues: Issue[];
}

const PURCHASE_GROUPS = ['purchase accounts', 'direct expenses', 'indirect expenses', 'purchase'];
const TAX_GROUPS = ['duties & taxes', 'duties and taxes', 'tax'];

export function suggestPurchaseLedger(line: ScanLine, company: { ledgers: LedgerRef[] }): LedgerSuggestionsResult {
  const issues: Issue[] = [];
  const desc = normalizeCompanyName(line.description.value ?? '');

  const purchaseCandidates = company.ledgers.filter(l => PURCHASE_GROUPS.includes(l.groupName.toLowerCase()));
  let best: { l: LedgerRef; score: number } | null = null;
  for (const l of purchaseCandidates) {
    const score = tokenSetRatio(desc, normalizeCompanyName(l.name));
    if (!best || score > best.score) best = { l, score };
  }

  const stockOrPurchase: LedgerSuggestion | null = best && best.score >= 60
    ? { ledgerId: best.l.id, ledgerName: best.l.name, side: 'Dr', suggested: true, note: `matched ${best.score}%` }
    : purchaseCandidates.length
      ? { ledgerName: purchaseCandidates[0].name, side: 'Dr', suggested: true, note: 'default purchase ledger' }
      : null;

  if (!stockOrPurchase) {
    issues.push({ code: 'NO_PURCHASE_LEDGER', severity: 'warn', message: 'No purchase ledger available in the chart.' });
  }

  const inputTax: LedgerSuggestion[] = [];
  const rate = line.gstRateBp.value;
  if (rate && rate > 0) {
    const half = rate / 2;
    inputTax.push(...findRateWise(company.ledgers, 'CGST', half));
    inputTax.push(...findRateWise(company.ledgers, 'SGST', half));
    inputTax.push(...findRateWise(company.ledgers, 'IGST', rate));
  }

  return { stockOrPurchase, inputTax, issues };
}

function findRateWise(ledgers: LedgerRef[], kind: 'CGST' | 'SGST' | 'IGST' | 'CESS', rateBp: Bp): LedgerSuggestion[] {
  const want = kind.toLowerCase();
  const rateStr = String(rateBp / 100);
  const out: LedgerSuggestion[] = [];
  for (const l of ledgers) {
    if (!TAX_GROUPS.includes(l.groupName.toLowerCase())) continue;
    const name = l.name.toLowerCase();
    if (!name.includes(want)) continue;
    if (!name.includes(rateStr)) continue;
    out.push({ ledgerId: l.id, ledgerName: l.name, side: 'Dr', suggested: true, note: `${kind} @ ${rateStr}%` });
  }
  if (!out.length) {
    for (const l of ledgers) {
      if (!TAX_GROUPS.includes(l.groupName.toLowerCase())) continue;
      const name = l.name.toLowerCase();
      if (name.includes(want)) {
        out.push({ ledgerId: l.id, ledgerName: l.name, side: 'Dr', suggested: true, note: `${kind} (rate not specified)` });
        break;
      }
    }
  }
  return out;
}
