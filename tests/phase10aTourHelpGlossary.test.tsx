// @vitest-environment jsdom
/**
 * LekhaPro: Phase 10A — Guided Tour Anchors, Help Topics, Multilingual Glossary
 * (EN / HI / KN) & Phase 7A–10A Hindi/Kannada Label Coverage Tests
 */

import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SidebarNav } from '../src/components/layout/SidebarNav';
import { FIRST_RUN_TOUR } from '../src/content/tourRegistry';
import { HELP_TOPICS, resolveHelpTopicForScreen } from '../src/content/help/helpTopicsRegistry';
import { GLOSSARY_ENTRIES, explainGstTerms } from '../src/shared/gstGlossary';
import { PHRASE_DICTIONARIES } from '../src/i18n/phrases';
import { HI_PHASE10A_PHRASES } from '../src/i18n/phrases/hi_phase10a';
import { KN_PHASE10A_PHRASES } from '../src/i18n/phrases/kn_phase10a';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeView: 'dashboard', setActiveView: vi.fn(), openTab: vi.fn(), openVoucherModal: vi.fn(),
    activeCompany: { id: 'c1', name: 'Test Co', entityType: 'PROPRIETORSHIP' }, pluginSettings: {}
  })
}));
vi.mock('../src/hooks/useFeature', () => ({ useFeature: () => true }));
vi.mock('../src/components/modals/wizardSteps/useEntityRegistry', () => ({ useEntityRegistry: () => ({ registry: {} }) }));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s, language: 'en' })
}));

afterEach(() => cleanup());

const REQUIRED_GLOSSARY_TERMS = [
  'IRN', 'IRP', 'Ack No', 'Part-A', 'Part-B', 'SupTyp',
  'RCM', 'SEZ', 'deemed export', 'effective rate', 'margin', 'hub'
];

describe('Phase 10A: Guided Tour, Help Topics, Glossary & Translations', () => {
  it('ensures every sidebar tour step (including new Phase 10A steps) points to an element that exists', () => {
    const { container } = render(<SidebarNav />);
    const drawn = new Set(
      Array.from(container.querySelectorAll('[data-tour-anchor]')).map((el) => el.getAttribute('data-tour-anchor'))
    );
    const sidebarSteps = FIRST_RUN_TOUR.steps.filter((s) => s.anchorId.startsWith('tour-sidebar-'));
    expect(sidebarSteps.length).toBeGreaterThanOrEqual(5);
    for (const step of sidebarSteps) {
      expect(drawn.has(step.anchorId), `${step.id} -> ${step.anchorId}`).toBe(true);
    }
  });

  it('covers every required glossary term in all offered languages (en, hi, kn)', () => {
    for (const term of REQUIRED_GLOSSARY_TERMS) {
      const entry = GLOSSARY_ENTRIES.find((g) => g.term.toLowerCase() === term.toLowerCase());
      expect(entry, `Missing glossary term: ${term}`).toBeDefined();
      expect(entry!.en.trim().length).toBeGreaterThan(10);
      expect(entry!.hi.trim().length).toBeGreaterThan(10);
      expect(entry!.kn.trim().length).toBeGreaterThan(10);
    }
    expect(explainGstTerms('SupTyp B2B with Part-B update', 'en')).toContain('SupTyp');
    expect(explainGstTerms('IRN generated on IRP', 'kn')).toContain('IRN');
  });

  it('provides localized help topics (en, hi, kn) for Hubs, E-Invoice, E-Way, Change View & Analyses', () => {
    for (const screen of ['saleshub', 'einvoicecenter', 'ewaycenter', 'ledgermonthlysummary', 'partyitemanalysis', 'movementanalysis']) {
      const topic = resolveHelpTopicForScreen(screen);
      expect(topic.screenIds).toContain(screen);
      expect(topic.en.title.length).toBeGreaterThan(3);
      expect(topic.hi.title.length).toBeGreaterThan(3);
      expect(topic.kn.title.length).toBeGreaterThan(3);
    }
    expect(HELP_TOPICS.some((t) => t.id === 'help_einvoice_center')).toBe(true);
    expect(HELP_TOPICS.some((t) => t.id === 'help_eway_center')).toBe(true);
  });

  it('registers all new Phase 7A–10A UI labels in both Hindi and Kannada dictionaries', () => {
    const hiKeys = Object.keys(HI_PHASE10A_PHRASES);
    const knKeys = Object.keys(KN_PHASE10A_PHRASES);
    expect(hiKeys).toEqual(knKeys);
    for (const k of hiKeys) {
      expect(PHRASE_DICTIONARIES.hi?.[k]).toBeTruthy();
      expect(PHRASE_DICTIONARIES.kn?.[k]).toBeTruthy();
    }
  });
});
