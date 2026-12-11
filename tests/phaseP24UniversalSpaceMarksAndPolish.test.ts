/**
 * LekhaPro: Phase P24 — Universal Space Row Colouring, Monthly-First TDZ Fix,
 * Global Ctrl+K Mount, Full Books Audit Mount, and Indian FY Period Presets Tests
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { buildIndianFyPeriodPresets } from '../src/shared/fyPeriodPresets';

const ROOT = path.resolve(__dirname, '..');

describe('Phase P24: Universal Space Marking, Monthly-First Fix & Global Mounts', () => {
  it('fixes metaInitialViewMode declaration order in LedgerStatementView', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'src/components/reports/LedgerStatementView.tsx'), 'utf8');
    const declIdx = txt.indexOf('const metaInitialViewMode =');
    const useIdx = txt.indexOf('metaInitialViewMode || baseCfg.viewMode');
    expect(declIdx).toBeGreaterThan(-1);
    expect(useIdx).toBeGreaterThan(declIdx);
  });

  it('wires Space-to-colour marking (useRowMarking + SelectionTray + onSpace) across Balance Sheet, P&L, and Monthly Summary', () => {
    for (const rel of [
      'src/components/reports/TFormatBalanceSheet.tsx',
      'src/components/reports/TFormatProfitAndLoss.tsx',
      'src/components/reports/IcaiVerticalBalanceSheet.tsx',
      'src/components/reports/IcaiVerticalProfitAndLoss.tsx',
      'src/components/reports/LedgerMonthlySummaryView.tsx'
    ]) {
      const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      expect(txt, `${rel} should use useRowMarking`).toContain('useRowMarking');
      expect(txt, `${rel} should render SelectionTray`).toContain('SelectionTray');
      expect(txt, `${rel} should bind onSpace to marking.toggleSpaceAt`).toContain('marking.toggleSpaceAt');
    }
  });

  it('mounts Global Ctrl+K CommandPaletteModal in GatewayViewRouter and FullBooksAuditScorecard in AiPluginStudioView', () => {
    const gvr = fs.readFileSync(path.join(ROOT, 'src/components/layout/GatewayViewRouter.tsx'), 'utf8');
    expect(gvr).toContain('CommandPaletteModal');
    expect(gvr).toContain("e.key.toLowerCase() === 'k'");

    const aps = fs.readFileSync(path.join(ROOT, 'src/components/plugin/AiPluginStudioView.tsx'), 'utf8');
    expect(aps).toContain('FullBooksAuditScorecard');
  });

  it('computes accurate Indian FY Q1–Q4 and Full FY period presets', () => {
    const presets = buildIndianFyPeriodPresets('2026-12-11');
    const q1 = presets.find((p) => p.id === 'q1');
    const q4 = presets.find((p) => p.id === 'q4');
    const full = presets.find((p) => p.id === 'full_fy');
    expect(q1).toMatchObject({ fromDate: '2026-04-01', toDate: '2026-06-30' });
    expect(q4).toMatchObject({ fromDate: '2027-01-01', toDate: '2027-03-31' });
    expect(full).toMatchObject({ fromDate: '2026-04-01', toDate: '2027-03-31' });
  });
});
