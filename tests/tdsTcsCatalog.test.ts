import { describe, it, expect } from 'vitest';
import { TDS_TCS_SECTIONS, findTdsTcsSection, listActiveTdsTcsSections, sectionLabel } from '../src/shared/tdsTcsCatalog';

describe('Round 7 Task 1: dated TDS/TCS catalog & new-Act labels', () => {
  it('switches thresholds cleanly on 2025-04-01 for 194H, 194J, 194I, 194T and removes 206C_1H', () => {
    expect(findTdsTcsSection('194H', '2025-03-31')?.version.thresholdAnnualPaise).toBe(15_000_00);
    expect(findTdsTcsSection('194H', '2025-04-01')?.version.thresholdAnnualPaise).toBe(20_000_00);

    expect(findTdsTcsSection('194J_PROF', '2025-03-31')?.version.thresholdAnnualPaise).toBe(30_000_00);
    expect(findTdsTcsSection('194J_PROF', '2025-04-01')?.version.thresholdAnnualPaise).toBe(50_000_00);

    expect(findTdsTcsSection('194I', '2025-03-31')?.version.thresholdAnnualPaise).toBe(2_40_000_00);
    expect(findTdsTcsSection('194I', '2025-04-01')?.version.thresholdAnnualPaise).toBe(6_00_000_00);
    expect(findTdsTcsSection('194I', '2025-04-01')?.version.thresholdSinglePaise).toBe(0);

    expect(findTdsTcsSection('194T', '2025-03-31')).toBeUndefined();
    expect(findTdsTcsSection('194T', '2025-04-01')).toBeTruthy();

    expect(listActiveTdsTcsSections('TCS', '2024-12-01').some((x) => x.def.code === '206C_1H')).toBe(true);
    expect(listActiveTdsTcsSections('TCS', '2025-06-01').some((x) => x.def.code === '206C_1H')).toBe(false);
  });

  it('formats sectionLabel with new Income-tax Act 2025 ref first from 2026-04-01', () => {
    const sec194C = findTdsTcsSection('194C', '2026-04-01')!.def;
    expect(sectionLabel(sec194C, '2026-04-01')).toMatch(/^393\(1\)/);
    expect(sectionLabel(sec194C, '2026-03-31')).toMatch(/^194C/);
  });

  it('ensures every section has at least one version and no overlapping date ranges', () => {
    for (const sec of TDS_TCS_SECTIONS) {
      expect(sec.versions.length).toBeGreaterThanOrEqual(1);
      for (let i = 0; i < sec.versions.length - 1; i++) {
        const a = sec.versions[i];
        const b = sec.versions[i + 1];
        if (a.validTo && b.validFrom) {
          expect(a.validTo < b.validFrom).toBe(true);
        }
      }
    }
  });
});
