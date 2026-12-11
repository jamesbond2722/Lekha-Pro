// @vitest-environment jsdom
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { buildFontFamilyStack } from '../src/theme/applyTheme';
import { LANGUAGE_OPTIONS } from '../src/i18n/types';
import { translatePhrase } from '../src/i18n/phraseTranslator';
import { LanguageProvider, useLanguage } from '../src/i18n/LanguageContext';
import { GlossaryModal } from '../src/components/modals/GlossaryModal';
import { TrialBalanceDiffModal } from '../src/components/reports/TrialBalanceDiffModal';
import { CalculatorBar } from '../src/components/common/CalculatorBar';
import type { TrialBalanceDiagnostics } from '../src/types/reportTypes';

const DIAGNOSTICS_MOCK: TrialBalanceDiagnostics = {
  openingDrPaise: 100000,
  openingCrPaise: 80000,
  stockItemsOpeningPaise: 20000,
  unmappedGroupCount: 0,
  suspenseLedgerCount: 1,
  suspenseNetPaise: 0,
  unbalancedVouchers: [],
  voucherDateSummary: {
    totalVouchers: 5,
    minDate: '2026-04-01',
    maxDate: '2026-04-30',
    periodVouchers: 5
  },
  causes: []
};

const LanguageSwitcherProbe: React.FC = () => {
  const { setLanguagePrefs, tr } = useLanguage();
  return (
    <div>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'kn', displayMode: 'script' })}>
        Switch KN
      </button>
      <button type="button" onClick={() => void setLanguagePrefs({ language: 'hi', displayMode: 'script' })}>
        Switch HI
      </button>
      <span data-testid="icai-line">{tr("Owners' Funds")}</span>
      <span data-testid="daybook-count">{tr('Showing {count} vouchers', { count: 42 })}</span>
      <CalculatorBar isOpen lastFocusedInput={null} onClose={() => {}} />
      <GlossaryModal isOpen onClose={() => {}} />
      <TrialBalanceDiffModal isOpen diagnostics={DIAGNOSTICS_MOCK} onClose={() => {}} />
    </div>
  );
};

describe('Phase 6: Authentic Desktop Fonts & Full-App Multi-Language Coverage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('prioritizes authentic Book Print Tiro Kannada & Nudi desktop fonts without NudiParijatha_Bold clobbering', () => {
    const knOpt = LANGUAGE_OPTIONS.find((o) => o.code === 'kn');
    expect(knOpt?.primaryFont).toContain('Lekha Kannada Native');
    expect(knOpt?.classicFont).toContain('"Tiro Kannada"');
    expect(knOpt?.classicFont).toContain('Nirmala Text');
    expect(knOpt?.classicFont).not.toContain('NudiParijatha');

    const knModern = buildFontFamilyStack('kn', 'modern');
    expect(knModern).toContain('Lekha Kannada Native');
    expect(knModern).toContain('Nirmala Text');
    expect(knModern.indexOf('"Lekha Kannada Native"')).toBeLessThan(knModern.indexOf('"Anek Kannada Variable"'));

    const knClassic = buildFontFamilyStack('kn', 'classic');
    expect(knClassic).toContain('"Tiro Kannada"');
    expect(knClassic).toContain('Lekha Nudi Heritage');
    expect(knClassic.indexOf('"Tiro Kannada"')).toBeLessThan(knClassic.indexOf('"Nirmala Text"'));

    for (const lang of ['hi', 'mr', 'gu', 'bn', 'ta', 'te', 'ml'] as const) {
      const stack = buildFontFamilyStack(lang, 'modern');
      expect(stack).toContain('Nirmala Text');
      const opt = LANGUAGE_OPTIONS.find((o) => o.code === lang);
      expect(opt?.primaryFont).toContain('Nirmala UI');
    }

    const css = fs.readFileSync(path.join(process.cwd(), 'src/i18n/indicFonts.css'), 'utf8');
    expect(css).toContain('font-weight: 500 900;');
    expect(css).toContain('font-weight: 100 500;');
    expect(css).toContain('font-weight: 600 900;');
    expect(css).not.toContain("local('NudiParijatha')");
    expect(css).toContain("local('Nirmala Text')");
    expect(css).not.toContain('U+20B9');
  });

  it('translates ICAI statements, placeholders, and suffix variants cleanly in Kannada & Hindi', () => {
    expect(translatePhrase("Owners' Funds", 'kn', 'script')).toBe('ಮಾಲೀಕರ ನಿಧಿ');
    expect(translatePhrase("Owners' Funds", 'hi', 'script')).toBe('स्वामी निधि');

    expect(translatePhrase('Showing {count} vouchers', 'kn', 'script', { count: 15 })).toBe(
      '15 ವೋಚರ್‌ಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ'
    );
    expect(translatePhrase('Test Connection (Port {port})', 'hi', 'script', { port: 9000 })).toBe(
      'कनेक्शन जाँचें (पोर्ट 9000)'
    );
    expect(translatePhrase('Save Lock Settings', 'kn', 'english')).toBe('Save Lock Settings');
  });

  it('switches full-screen modals, calculator, and statement strings live in LanguageProvider', async () => {
    render(
      <LanguageProvider>
        <LanguageSwitcherProbe />
      </LanguageProvider>
    );

    expect(screen.getByText('Glossary of terms')).toBeTruthy();
    expect(screen.getByText('Trial Balance Difference Detective')).toBeTruthy();
    expect(screen.getByText('Calculator (Ctrl+N)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Switch KN' }));
    expect(await screen.findByText('ಮಾಲೀಕರ ನಿಧಿ')).toBeTruthy();
    expect(screen.getByTestId('daybook-count').textContent).toBe('42 ವೋಚರ್‌ಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ');
    expect(screen.getByText('ಪದಕೋಶ')).toBeTruthy();
    expect(screen.getByText('ಶಿಲ್ಕು ತಪಶೀಲು ವ್ಯತ್ಯಾಸ ಪತ್ತೆದಾರ')).toBeTruthy();
    expect(screen.getByText('ಕ್ಯಾಲ್ಕ್ಯುಲೇಟರ್ (Ctrl+N)')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Switch HI' }));
    expect(await screen.findByText('स्वामी निधि')).toBeTruthy();
    expect(screen.getByText('शब्दावली')).toBeTruthy();
    expect(screen.getByText('तलपट अंतर जाँचकर्ता')).toBeTruthy();
  });
});
