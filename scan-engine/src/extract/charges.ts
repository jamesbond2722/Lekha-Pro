// path: src/extract/charges.ts
import type { Issue, Word, BBox } from '../core/types';
import type { Line } from '../layout/lines';
import type { PageZones } from '../layout/zones';
import type { ChargeLine } from '../core/types';
import { parseMoney } from '../core/money';
import { parseRateBp } from '../core/qty';

export interface ChargesResult {
  charges: ChargeLine[];
  issues: Issue[];
}

const KIND_PATTERNS: { kind: ChargeLine['kind']; patterns: string[] }[] = [
  { kind: 'freight', patterns: ['freight', 'transport', 'carriage', 'lorry', 'delivery charges'] },
  { kind: 'packing', patterns: ['packing', 'packaging', 'forwarding'] },
  { kind: 'insurance', patterns: ['insurance'] },
  { kind: 'discount', patterns: ['discount', 'disc', 'trade discount', 'cash discount'] },
  { kind: 'roundoff', patterns: ['round off', 'roundoff', 'rounding'] },
  { kind: 'tcs', patterns: ['tcs', 'tax collected at source'] },
];

export function findCharges(zones: PageZones): ChargesResult {
  const issues: Issue[] = [];
  const charges: ChargeLine[] = [];
  const anyZones = zones as any;
  const lines: Line[] = anyZones.lines ?? [];
  const totalsTop = anyZones.totalsBlock?.top ?? Number.POSITIVE_INFINITY;

  for (const ln of lines) {
    const t = ln.text.toLowerCase();
    if (!/\d/.test(t)) continue;
    const kind = classify(t);
    if (!kind) continue;
    const amountWord = pickAmount(ln.words);
    if (!amountWord) continue;
    const parsed = parseMoney(amountWord.text);
    if (parsed.paise === null) continue;
    const rateBp = extractRate(t);
    const where: BBox = { page: 0, x: amountWord.x, y: amountWord.y, w: amountWord.w, h: amountWord.h };
    charges.push({
      kind,
      label: ln.text.trim(),
      amountPaise: parsed.paise,
      gstRateBp: rateBp ?? undefined,
      where,
    });
    if (ln.y >= totalsTop - 2 && kind !== 'roundoff') {
      issues.push({
        code: 'CHARGE_INSIDE_TOTALS', severity: 'info',
        message: `Charge "${ln.text}" appears inside the totals block; verify not double-counted.`,
      });
    }
  }

  return { charges, issues };
}

function classify(t: string): ChargeLine['kind'] | null {
  for (const k of KIND_PATTERNS) {
    for (const p of k.patterns) {
      if (t.includes(p)) return k.kind;
    }
  }
  return null;
}

function pickAmount(words: Word[]): Word | null {
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    if (parseMoney(w.text).paise !== null) return w;
  }
  return null;
}

function extractRate(t: string): number | null {
  const m = t.match(/@\s*(\d+(?:\.\d+)?)\s*%/);
  if (!m) return null;
  return parseRateBp(m[1] + '%').bp;
}

export interface DiscountPlacement {
  placement: 'before_tax' | 'after_tax' | 'unknown';
  reason: string;
}

export function decideDiscountPlacement(
  discountPaise: number,
  taxableTotalPaise: number,
  sumLineTaxablePaise: number,
  sumLineGrossPaise: number,
): DiscountPlacement {
  if (discountPaise <= 0) return { placement: 'unknown', reason: 'no discount' };
  const beforeOk = Math.abs(taxableTotalPaise - (sumLineGrossPaise - discountPaise)) <= 1
    && Math.abs(sumLineTaxablePaise - (sumLineGrossPaise - discountPaise)) <= 1;
  const afterOk = !beforeOk && Math.abs(taxableTotalPaise - sumLineTaxablePaise) <= 1;
  if (beforeOk) return { placement: 'before_tax', reason: 'line sum matches gross minus discount' };
  if (afterOk) return { placement: 'after_tax', reason: 'totals taxable equals line sum; discount applied later' };
  return { placement: 'unknown', reason: 'neither reading fits exactly' };
}
