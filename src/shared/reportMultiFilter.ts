import { rupeesToPaise } from '../utils/formatters';

export type FilterFieldKey =
  | 'any'
  | 'particulars'
  | 'group'
  | 'hsn'
  | 'valuationMethod'
  | 'voucherType'
  | 'voucherNo'
  | 'narration'
  | 'amount'
  | 'openingValue'
  | 'inwardValue'
  | 'outwardValue'
  | 'avgRate'
  | 'openingQty'
  | 'inwardQty'
  | 'outwardQty'
  | 'closingQty'
  | 'overdueDays'
  | 'drCr';

export type FilterOperator =
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'exact'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'eq'
  | 'neq'
  | 'between';

export const NUMERIC_FILTER_FIELDS = new Set<FilterFieldKey>([
  'amount',
  'openingValue',
  'inwardValue',
  'outwardValue',
  'avgRate',
  'openingQty',
  'inwardQty',
  'outwardQty',
  'closingQty',
  'overdueDays'
]);

export interface MultiFilterRule {
  id: string;
  field: FilterFieldKey;
  operator: FilterOperator;
  value: string;
  valueTo?: string;
}

export interface MultiFilterSpec {
  quickText: string;
  combinator: 'AND' | 'OR';
  hideZero: boolean;
  rules: MultiFilterRule[];
}

export const EMPTY_MULTI_FILTER: MultiFilterSpec = {
  quickText: '',
  combinator: 'AND',
  hideZero: false,
  rules: []
};

export interface FilterableFields {
  particulars?: string;
  group?: string;
  hsn?: string;
  valuationMethod?: string;
  voucherType?: string;
  voucherNo?: string;
  narration?: string;
  drCr?: 'Dr' | 'Cr' | '';
  amountPaise?: number;
  openingValuePaise?: number;
  inwardValuePaise?: number;
  outwardValuePaise?: number;
  avgRatePaise?: number;
  openingQtyMilli?: number;
  inwardQtyMilli?: number;
  outwardQtyMilli?: number;
  closingQtyMilli?: number;
  overdueDays?: number;
  isZero?: boolean;
}

function matchStringOp(target: string | undefined | null, op: FilterOperator, val: string): boolean {
  const hay = (target || '').trim().toLowerCase();
  const needle = val.trim().toLowerCase();
  if (!needle) return true;
  if (op === 'not_contains') return !hay.includes(needle);
  if (op === 'starts_with') return hay.startsWith(needle);
  if (op === 'ends_with') return hay.endsWith(needle);
  if (op === 'exact') return hay === needle;
  return hay.includes(needle);
}

function parseScaledFilterInput(raw: string, scale: 'paise' | 'milli' | 'int'): number {
  const s = raw.trim();
  if (!s) return NaN;
  if (scale === 'paise') {
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n * 100) : rupeesToPaise(s);
  }
  const n = Number(s);
  if (!Number.isFinite(n)) return NaN;
  return scale === 'milli' ? Math.round(n * 1000) : Math.round(n);
}

function matchSignedNumericOp(actual: number, op: FilterOperator, v1: string, v2: string | undefined, scale: 'paise' | 'milli' | 'int'): boolean {
  const val = Math.round(actual || 0);
  const p1 = parseScaledFilterInput(v1, scale);
  const p2 = parseScaledFilterInput(v2 || '', scale);
  if (op === 'gt') return Number.isFinite(p1) ? val > p1 : true;
  if (op === 'gte') return Number.isFinite(p1) ? val >= p1 : true;
  if (op === 'lt') return Number.isFinite(p1) ? val < p1 : true;
  if (op === 'lte') return Number.isFinite(p1) ? val <= p1 : true;
  if (op === 'eq') return Number.isFinite(p1) ? val === p1 : true;
  if (op === 'neq') return Number.isFinite(p1) ? val !== p1 : true;
  if (op === 'between') {
    const low = Number.isFinite(p1) ? val >= p1 : true;
    const high = Number.isFinite(p2) ? val <= p2 : true;
    return low && high;
  }
  return true;
}

export function evaluateFilterRule(fields: FilterableFields, rule: MultiFilterRule): boolean {
  const val = rule.value.trim();
  if (!val && !(rule.operator === 'between' && rule.valueTo?.trim())) return true;

  const numMap: Partial<Record<FilterFieldKey, { v: number; s: 'paise' | 'milli' | 'int' }>> = {
    amount: { v: fields.amountPaise || 0, s: 'paise' },
    openingValue: { v: fields.openingValuePaise || 0, s: 'paise' },
    inwardValue: { v: fields.inwardValuePaise || 0, s: 'paise' },
    outwardValue: { v: fields.outwardValuePaise || 0, s: 'paise' },
    avgRate: { v: fields.avgRatePaise || 0, s: 'paise' },
    openingQty: { v: fields.openingQtyMilli || 0, s: 'milli' },
    inwardQty: { v: fields.inwardQtyMilli || 0, s: 'milli' },
    outwardQty: { v: fields.outwardQtyMilli || 0, s: 'milli' },
    closingQty: { v: fields.closingQtyMilli || 0, s: 'milli' },
    overdueDays: { v: fields.overdueDays || 0, s: 'int' }
  };
  const numCfg = numMap[rule.field];
  if (numCfg) {
    return matchSignedNumericOp(numCfg.v, rule.operator, rule.value, rule.valueTo, numCfg.s);
  }
  if (rule.field === 'drCr') {
    const side = (fields.drCr || '').toLowerCase();
    return rule.operator === 'not_contains' ? side !== val.toLowerCase() : side === val.toLowerCase();
  }
  if (rule.field === 'any') {
    const combined = [fields.particulars, fields.group, fields.hsn, fields.valuationMethod, fields.voucherType, fields.voucherNo, fields.narration]
      .filter(Boolean)
      .join(' ');
    return matchStringOp(combined, rule.operator, rule.value);
  }
  return matchStringOp((fields as any)[rule.field], rule.operator, rule.value);
}

export function matchesMultiFilter<T>(
  item: T,
  spec: MultiFilterSpec,
  extract: (row: T) => FilterableFields
): boolean {
  const f = extract(item);
  if (spec.hideZero && f.isZero) return false;

  if (spec.quickText.trim()) {
    const hay = [f.particulars, f.group, f.voucherType, f.voucherNo, f.narration]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(spec.quickText.trim().toLowerCase())) return false;
  }

  const activeRules = spec.rules.filter((r) => r.value.trim() !== '' || (r.operator === 'between' && (r.valueTo || '').trim() !== ''));
  if (activeRules.length === 0) return true;

  if (spec.combinator === 'OR') {
    return activeRules.some((r) => evaluateFilterRule(f, r));
  }
  return activeRules.every((r) => evaluateFilterRule(f, r));
}

export function countActiveMultiFilters(spec: MultiFilterSpec): number {
  const ruleCount = spec.rules.filter((r) => r.value.trim() !== '' || (r.valueTo || '').trim() !== '').length;
  return ruleCount + (spec.quickText.trim() ? 1 : 0) + (spec.hideZero ? 1 : 0);
}
