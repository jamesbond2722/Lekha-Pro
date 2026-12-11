// path: src/match/templates.ts
import type { SupplierTemplate, IsoDate } from '../core/types';

export interface TemplateCorrection {
  columnOrder?: string[];
  labelFixes?: Record<string, string>;
  itemAliases?: Record<string, string>;
}

export function learnFromCorrection(
  existing: SupplierTemplate | undefined,
  supplierKey: string,
  original: TemplateCorrection,
  corrected: TemplateCorrection,
  today: IsoDate,
): SupplierTemplate {
  const base: SupplierTemplate = existing ?? {
    supplierKey,
    columnOrder: [],
    labelFixes: {},
    itemAliases: {},
    lastUsed: today,
  };
  const next: SupplierTemplate = {
    ...base,
    columnOrder: corrected.columnOrder ?? base.columnOrder,
    labelFixes: { ...(base.labelFixes ?? {}), ...(corrected.labelFixes ?? {}) },
    itemAliases: { ...(base.itemAliases ?? {}), ...(corrected.itemAliases ?? {}) },
    lastUsed: today,
  };
  // Never allow a template to unlearn a money value; it only stores hints.
  void original;
  return next;
}

export function applyTemplate(t: SupplierTemplate | undefined, colType: string): { order: number; labelFix?: string } | null {
  if (!t) return null;
  const idx = t.columnOrder?.indexOf(colType) ?? -1;
  const labelFix = t.labelFixes?.[colType];
  if (idx === -1 && !labelFix) return null;
  return { order: idx, labelFix };
}

export function forget(t: SupplierTemplate, keys: (keyof SupplierTemplate)[]): SupplierTemplate {
  const next = { ...t };
  for (const k of keys) {
    if (k === 'columnOrder') next.columnOrder = [];
    else if (k === 'labelFixes') next.labelFixes = {};
    else if (k === 'itemAliases') next.itemAliases = {};
  }
  return next;
}

export const TEMPLATE_VERSION = 1;
