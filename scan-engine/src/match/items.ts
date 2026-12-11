// path: src/match/items.ts
import type { ItemRef, ScanLine, Issue, SupplierTemplate } from '../core/types';
import { normalizeCompanyName } from '../core/text';
import { tokenSetRatio } from '../core/fuzzy';

export interface ItemCandidate {
  itemId: string;
  itemName: string;
  score: number;
  reason: 'alias' | 'exact' | 'hsn_fuzzy' | 'fuzzy';
}

export interface ItemMatchResult {
  best: ItemCandidate | null;
  candidates: ItemCandidate[];
  needsChoice: boolean;
  issues: Issue[];
}

const UNIT_ALIASES: Record<string, string> = {
  nos: 'NOS', no: 'NOS', pc: 'PCS', pcs: 'PCS', piece: 'PCS', pieces: 'PCS',
  kg: 'KG', kgs: 'KG', kilogram: 'KG', g: 'GM', gm: 'GM', gram: 'GM',
  mtr: 'MTR', m: 'MTR', meter: 'MTR', metre: 'MTR',
  ltr: 'LTR', l: 'LTR', litre: 'LTR', liter: 'LTR',
  box: 'BOX', set: 'SET', pkt: 'PKT', pack: 'PKT',
  doz: 'DOZ', dozen: 'DOZ', bag: 'BAG', drum: 'DRUM',
};

export function normalizeUnit(u: string | null | undefined): string | null {
  if (!u) return null;
  const key = u.toLowerCase().replace(/[^a-z]/g, '');
  return UNIT_ALIASES[key] ?? u.toUpperCase();
}

export function matchItem(line: ScanLine, items: ItemRef[], template?: SupplierTemplate): ItemMatchResult {
  const issues: Issue[] = [];
  const desc = normalizeCompanyName(line.description.value ?? '');
  const hsn = line.hsn.value ?? null;
  if (!desc) return { best: null, candidates: [], needsChoice: false, issues };

  const candidates: ItemCandidate[] = [];

  const aliases = template?.itemAliases ?? {};
  for (const [alias, target] of Object.entries(aliases)) {
    if (normalizeCompanyName(alias) === desc) {
      const item = items.find(i => i.id === target || normalizeCompanyName(i.name) === normalizeCompanyName(target));
      if (item) candidates.push({ itemId: item.id, itemName: item.name, score: 100, reason: 'alias' });
    }
  }

  if (!candidates.length) {
    for (const it of items) {
      if (normalizeCompanyName(it.name) === desc) {
        candidates.push({ itemId: it.id, itemName: it.name, score: 96, reason: 'exact' });
      }
    }
  }

  if (!candidates.length && hsn) {
    for (const it of items) {
      if (!it.hsn) continue;
      if (it.hsn === hsn) {
        const ts = tokenSetRatio(desc, normalizeCompanyName(it.name));
        if (ts >= 60) {
          candidates.push({ itemId: it.id, itemName: it.name, score: Math.min(90, 60 + Math.floor(ts / 3)), reason: 'hsn_fuzzy' });
        }
      }
    }
  }

  if (!candidates.length) {
    for (const it of items) {
      const ts = tokenSetRatio(desc, normalizeCompanyName(it.name));
      if (ts >= 80) candidates.push({ itemId: it.id, itemName: it.name, score: ts, reason: 'fuzzy' });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0] ?? null;
  const second = candidates[1];
  const needsChoice = !top || (second !== undefined && (top.score - second.score) <= 5);

  if (!top) {
    issues.push({
      code: 'ITEM_NOT_FOUND', severity: 'info', field: 'description',
      message: `No item matches "${line.description.value ?? ''}"; suggest creating a new item.`,
    });
  } else if (needsChoice) {
    issues.push({
      code: 'ITEM_AMBIGUOUS', severity: 'warn', field: 'description',
      message: `Multiple items close: ${candidates.slice(0, 3).map(c => c.itemName).join(' / ')}`,
    });
  }

  return { best: top, candidates: candidates.slice(0, 5), needsChoice, issues };
}
