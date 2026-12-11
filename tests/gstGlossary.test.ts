import { describe, expect, it } from 'vitest';
import { explainGstTerms, ITC_RULE_LABELS } from '../src/shared/gstGlossary';

describe('explainGstTerms', () => {
  it('explains a known code', () => {
    expect(explainGstTerms('Rule 88C (DRC-01B) - output tax mismatch')).toContain('DRC-01B');
    expect(explainGstTerms('IMS CN pending')).toContain('IMS');
  });
  it('explains several codes, one per line', () => {
    const out = explainGstTerms('ITC blocked for GSTR-3B')!;
    expect(out.split('\n')).toHaveLength(2);
  });
  it('returns undefined when no code is present', () => {
    expect(explainGstTerms('Matched with books')).toBeUndefined();
    expect(explainGstTerms('')).toBeUndefined();
  });
  it('does not match inside longer words', () => {
    expect(explainGstTerms('LIMS and PITCH')).toBeUndefined();
  });
});

describe('ITC_RULE_LABELS', () => {
  it('has plain words and the legal rule for each tab', () => {
    expect(ITC_RULE_LABELS.rule42.plain).toBe('Common input tax: split between taxable and exempt sales');
    expect(ITC_RULE_LABELS.rule43.legal).toBe('Rule 43');
    expect(ITC_RULE_LABELS.rule37.legal).toBe('Rule 37 / 37A');
  });
});
