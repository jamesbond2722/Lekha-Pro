import { describe, expect, it } from 'vitest';
import { EMPTY_MULTI_FILTER, matchesMultiFilter } from '../src/shared/reportMultiFilter';

describe('Phase 10: Tally-Grade Multi-Filter (Negative Stock, Qty, Rate, Costing Method)', () => {
  const sampleItems = [
    { name: 'Pipe A', group: 'CPVC', hsn: '3917', closingQtyMilli: -5000, closingValuePaise: -25000, valuationMethod: 'WEIGHTED_AVG' },
    { name: 'Valve B', group: 'Brass', hsn: '8481', closingQtyMilli: 0, closingValuePaise: 0, valuationMethod: 'FIFO' },
    { name: 'Elbow C', group: 'CPVC', hsn: '3917', closingQtyMilli: 20000, closingValuePaise: 100000, valuationMethod: 'WEIGHTED_AVG' }
  ];

  const extract = (s: (typeof sampleItems)[number]) => ({
    particulars: s.name,
    group: s.group,
    hsn: s.hsn,
    closingQtyMilli: s.closingQtyMilli,
    amountPaise: s.closingValuePaise,
    valuationMethod: s.valuationMethod
  });

  it('filters negative stock (closingQty < 0) using signed numeric comparison', () => {
    const spec = {
      ...EMPTY_MULTI_FILTER,
      rules: [{ id: '1', field: 'closingQty' as const, operator: 'lt' as const, value: '0' }]
    };
    const matched = sampleItems.filter((s) => matchesMultiFilter(s, spec, extract));
    expect(matched.map((m) => m.name)).toEqual(['Pipe A']);
  });

  it('filters by Costing Method and Qty range (>= 0 and <= 15)', () => {
    const spec = {
      ...EMPTY_MULTI_FILTER,
      rules: [
        { id: '1', field: 'valuationMethod' as const, operator: 'exact' as const, value: 'FIFO' },
        { id: '2', field: 'closingQty' as const, operator: 'between' as const, value: '0', valueTo: '15' }
      ]
    };
    const matched = sampleItems.filter((s) => matchesMultiFilter(s, spec, extract));
    expect(matched.map((m) => m.name)).toEqual(['Valve B']);
  });
});
