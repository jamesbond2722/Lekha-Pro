/**
 * LekhaPro: Context-Aware Help Center Topics Registry (F3)
 * Combines core screen guides + how-to + troubleshooting topics, and resolves
 * `{shortcut:<id>}` dynamically from `shortcutMap.ts` and `{stat:<key>}` from
 * Statutory Master values (Rule 16). Strictly < 300 lines.
 */

import { SHORTCUT_DEFINITIONS } from '../../shortcuts/shortcutMap';
import { CORE_HELP_TOPICS } from './helpTopicsCore';
import { HOWTO_AND_TROUBLESHOOT_TOPICS } from './helpTopicsHowToAndTroubleshoot';
import { PHASE10A_HELP_TOPICS } from './helpTopicsPhase10a';

export type HelpTopicCategory = 'this_screen' | 'getting_started' | 'how_do_i' | 'fix_problem';

export interface LocalizedHelpText {
  title: string;
  summary: string;
  steps: string[];
  reviewStatus?: 'verified' | 'draft, owner to review';
}

export interface HelpTopicEntry {
  id: string;
  category: HelpTopicCategory;
  screenIds: string[];
  shortcutIds: string[];
  keywords: string[];
  en: LocalizedHelpText;
  hi: LocalizedHelpText;
  kn: LocalizedHelpText;
}

export const HELP_TOPICS: HelpTopicEntry[] = [
  ...CORE_HELP_TOPICS,
  ...HOWTO_AND_TROUBLESHOOT_TOPICS,
  ...PHASE10A_HELP_TOPICS
];

const SHORTCUT_KEY_MAP = new Map<string, string>(
  SHORTCUT_DEFINITIONS.map((s) => [s.id, s.keyCombo]),
);

export function resolveDynamicHelpText(
  text: string,
  statutoryLookup?: (key: string) => string | null,
): string {
  return text
    .replace(/\{shortcut:([a-z0-9_]+)\}/gi, (_m, id: string) => SHORTCUT_KEY_MAP.get(id) || id)
    .replace(/\{stat:([a-z0-9_.]+)\}/gi, (_m, key: string) => statutoryLookup?.(key) ?? key);
}

export function resolveHelpTopicForScreen(screenId: string): HelpTopicEntry {
  const norm = (screenId || '').trim().toLowerCase();
  return (
    HELP_TOPICS.find((t) => t.screenIds.includes(norm)) ||
    HELP_TOPICS[0]
  );
}

export function searchHelpTopics(
  query: string,
  lang: 'en' | 'hi' | 'kn' = 'en'
): HelpTopicEntry[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return HELP_TOPICS;
  return HELP_TOPICS.filter((topic) => {
    const loc = topic[lang] || topic.en;
    const hay = `${loc.title} ${loc.summary} ${loc.steps.join(' ')} ${topic.keywords.join(' ')}`.toLowerCase();
    return q.split(/\s+/).every((part) => hay.includes(part));
  });
}
