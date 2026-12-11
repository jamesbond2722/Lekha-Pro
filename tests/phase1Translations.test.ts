import { describe, it, expect } from 'vitest';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import { HI_PHASE1_PHRASES } from '../src/i18n/phrases/hi_phase1';
import { KN_PHASE1_PHRASES } from '../src/i18n/phrases/kn_phase1';

describe('Phase 1 labels exist in Hindi and Kannada', () => {
  const keys = Object.keys(HI_PHASE1_PHRASES);
  it('Hindi and Kannada cover the same English labels', () => {
    expect(Object.keys(KN_PHASE1_PHRASES).sort()).toEqual([...keys].sort());
  });
  it.each(keys)('%s is translated and wired into the dictionaries', (k) => {
    expect(PHRASE_DICTIONARIES.hi?.[k]).toBe(HI_PHASE1_PHRASES[k]);
    expect(PHRASE_DICTIONARIES.kn?.[k]).toBe(KN_PHASE1_PHRASES[k]);
    expect(HI_PHASE1_PHRASES[k]).not.toBe(k);
    expect(KN_PHASE1_PHRASES[k]).not.toBe(k);
  });
  it('includes the Turn on in Features label', () => {
    expect(keys).toContain('Turn on in Features');
  });
});
