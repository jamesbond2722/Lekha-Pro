import { describe, expect, it } from 'vitest';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { validateIndianGstin } from '../src/shared/gstinValidator';

describe('SAMPLE_IDENTITY integrity', () => {
  it('ships Mod-36 valid Karnataka and Maharashtra demo GSTINs', () => {
    const ka = validateIndianGstin(SAMPLE_IDENTITY.companyGstinKarnataka);
    expect(ka.valid).toBe(true);
    expect(ka.stateCode).toBe('29');
    expect(ka.pan).toBe(SAMPLE_IDENTITY.pan);

    const mh = validateIndianGstin(SAMPLE_IDENTITY.partyGstinMaharashtra);
    expect(mh.valid).toBe(true);
    expect(mh.stateCode).toBe('27');
    expect(mh.pan).toBe(SAMPLE_IDENTITY.pan);
  });

  it('keeps an explicitly invalid GSTIN for negative test cases', () => {
    const bad = validateIndianGstin(SAMPLE_IDENTITY.invalidSampleGstin);
    expect(bad.valid).toBe(false);
  });
});
