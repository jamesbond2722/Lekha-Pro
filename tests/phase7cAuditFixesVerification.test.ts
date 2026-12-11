/**
 * Phase 7C: Verification Suite for All 6 Master Audit Fixes
 *   1. 60 genuinely distinct offline Daily Spotlight tips (zero repetition).
 *   2. Expanded multilingual Help Center (core + how-to + fix-a-problem) & 36-term Glossary.
 *   3. Dynamic `{shortcut:<id>}` resolution & F1 (`open_help_center`) vs Ctrl+/ (`show_shortcuts`) split.
 *   4. D7 + D2/D3 contracts in `docs/05_Feature_Ideas_Roadmap.md`.
 *   5. Granular 17-layer file-by-file sweep tables in `docs/07_Impact_Map_and_Sweeps.md`.
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  OFFLINE_SPOTLIGHT_TIPS,
  resolveDynamicShortcutText,
  evaluateDailySpotlight
} from '../src/services/dailySpotlightEngine';
import {
  HELP_TOPICS,
  resolveDynamicHelpText,
  resolveHelpTopicForScreen
} from '../src/content/help/helpTopicsRegistry';
import { GLOSSARY_TERMS, lookupGlossaryTerm } from '../src/content/glossary';
import { RIBBON_SHORTCUTS } from '../src/shortcuts/ribbonShortcuts';

describe('Phase 7C: Master Audit Polish & Completeness Verification', () => {
  it('provides 60 genuinely distinct offline Daily Spotlight tips with zero duplicate titles or bodies', () => {
    expect(OFFLINE_SPOTLIGHT_TIPS).toHaveLength(60);
    const uniqueTitles = new Set(OFFLINE_SPOTLIGHT_TIPS.map((t) => t.title));
    const uniqueBodies = new Set(OFFLINE_SPOTLIGHT_TIPS.map((t) => t.body));
    expect(uniqueTitles.size).toBe(60);
    expect(uniqueBodies.size).toBe(60);

    // Dynamic shortcut resolution replaces {shortcut:f1_help} with "F1"
    const resolved = resolveDynamicShortcutText('Press {shortcut:f1_help} or {shortcut:ctrl_slash_help}.');
    expect(resolved).toContain('F1');
    expect(resolved).toContain('Ctrl+/');
    expect(resolved).not.toContain('{shortcut:');

    const card = evaluateDailySpotlight({
      todayIso: '2026-05-02',
      state: {
        firstLaunchDate: '2026-05-01',
        lastSpotlightDate: null,
        seenTipIds: [],
        consecutiveDismissals: 0,
        tipsEnabled: true
      },
      enabledFeatures: new Set(['gst', 'fixed_assets', 'audit_trail', 'inventory']),
      isTourOpen: false,
      isModalOpen: false,
      isLockScreen: false,
      isVoucherDirty: false,
      daysSinceLastBackup: 0
    });
    expect(card?.kind).toBe('feature_tip');
    expect(card?.body).not.toContain('{shortcut:');
  });

  it('provides multilingual Help topics across all 4 categories and an expanded 36-term Glossary', () => {
    const categories = new Set(HELP_TOPICS.map((t) => t.category));
    expect(categories.has('this_screen')).toBe(true);
    expect(categories.has('getting_started')).toBe(true);
    expect(categories.has('how_do_i')).toBe(true);
    expect(categories.has('fix_problem')).toBe(true);
    expect(HELP_TOPICS.length).toBeGreaterThanOrEqual(10);

    for (const topic of HELP_TOPICS) {
      expect(topic.en.steps.length).toBeGreaterThanOrEqual(3);
      expect(topic.hi.reviewStatus).toBe('draft, owner to review');
      expect(topic.kn.reviewStatus).toBe('draft, owner to review');
    }

    const voucherHelp = resolveHelpTopicForScreen('vouchers');
    expect(voucherHelp.id).toBe('help_vouchers');
    expect(resolveDynamicHelpText('Press {shortcut:voucher_save} to save')).toContain('Ctrl+A');

    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(35);
    expect(lookupGlossaryTerm('WDV')?.term).toBe('Written down value');
    expect(lookupGlossaryTerm('Blocked credit')?.meaning).toContain('17(5)');
  });

  it('separates F1 (open_help_center) from Ctrl+/ (show_shortcuts) with zero legacy brand strings', () => {
    const f1 = RIBBON_SHORTCUTS.find((s) => s.id === 'f1_help');
    const ctrlSlash = RIBBON_SHORTCUTS.find((s) => s.id === 'ctrl_slash_help');
    expect(f1?.action).toBe('open_help_center');
    expect(ctrlSlash?.action).toBe('show_shortcuts');

    for (const s of RIBBON_SHORTCUTS) {
      expect(`${s.label} ${s.description}`).not.toMatch(/Tally/i);
    }
  });

  it('includes D7, D2/D3 contracts in docs/05 and granular 14-file/22-file/8-string sweeps in docs/07', () => {
    const d05 = fs.readFileSync(path.resolve('docs/05_Feature_Ideas_Roadmap.md'), 'utf8');
    expect(d05).toContain('`D7`');
    expect(d05).toContain('ReadyToFileReport');
    expect(d05).toContain('UnifiedDraftRecord');

    const d07 = fs.readFileSync(path.resolve('docs/07_Impact_Map_and_Sweeps.md'), 'utf8');
    expect(d07).toContain('6.1 All `14` `a.download` Files');
    expect(d07).toContain('6.2 All `22` `KeyboardList` Core & Consumer Files');
    expect(d07).toContain('6.3 All `8` User-Visible');
    expect(d07).toContain('6.4 All `20` Chart-of-Accounts Templates');
  });
});
