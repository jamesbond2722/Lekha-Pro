/**
 * LekhaPro: Daily Feature Spotlight ("Did you know?") Engine (F2)
 * Shows at most ONE card per local calendar day (never on Day 1 when the tour runs),
 * respects priority order (backup nudge -> statutory due date -> what's new -> 60 distinct tips),
 * resolves `{shortcut:<id>}` dynamically from `shortcutMap.ts`, and offers to turn tips off
 * after 3 consecutive dismissals.
 * Rule: Strictly < 300 lines. Zero browser-storage calls; state persisted in SQLite app_settings.
 */

import { SHORTCUT_DEFINITIONS } from '../shortcuts/shortcutMap';
import { OFFLINE_SPOTLIGHT_TIPS, type SpotlightTip } from '../content/dailySpotlightTips';

export { OFFLINE_SPOTLIGHT_TIPS, type SpotlightTip };

export interface SpotlightState {
  firstLaunchDate: string; // YYYY-MM-DD
  lastSpotlightDate: string | null;
  seenTipIds: string[];
  consecutiveDismissals: number;
  tipsEnabled: boolean;
}

export interface SpotlightEvaluationInput {
  todayIso: string; // YYYY-MM-DD local date
  state: SpotlightState;
  enabledFeatures: Set<string>;
  isTourOpen: boolean;
  isModalOpen: boolean;
  isLockScreen: boolean;
  isVoucherDirty: boolean;
  daysSinceLastBackup: number | null;
  upcomingDueNotice?: { title: string; body: string; targetView: string } | null;
  whatsNewNotice?: { title: string; body: string; targetView: string } | null;
  packDeliveredTips?: SpotlightTip[];
}

export interface SpotlightCardPayload {
  kind: 'backup_nudge' | 'compliance_nudge' | 'whats_new' | 'feature_tip';
  tipId: string;
  title: string;
  body: string;
  shortcutIds: string[];
  targetView: string;
  offerDisableAfterDismiss: boolean;
}

const SHORTCUT_KEY_BY_ID = new Map<string, string>(
  SHORTCUT_DEFINITIONS.map((s) => [s.id, s.keyCombo]),
);

export function resolveDynamicShortcutText(text: string): string {
  return text.replace(/\{shortcut:([a-z0-9_]+)\}/gi, (_match, id: string) => {
    return SHORTCUT_KEY_BY_ID.get(id) || id;
  });
}

export function evaluateDailySpotlight(input: SpotlightEvaluationInput): SpotlightCardPayload | null {
  const { todayIso, state, enabledFeatures } = input;
  if (!state.tipsEnabled) return null;
  if (input.isTourOpen || input.isModalOpen || input.isLockScreen || input.isVoucherDirty) return null;
  // Never show on Day 1 (the first-run tour covers Day 1)
  if (state.firstLaunchDate === todayIso) return null;
  // At most once per local calendar day (handles backward clock changes safely)
  if (state.lastSpotlightDate === todayIso) return null;

  const offerDisableAfterDismiss = state.consecutiveDismissals >= 2;

  // Priority (a): Data-safety backup nudge (no backup in >= 3 days or never backed up)
  if (input.daysSinceLastBackup === null || input.daysSinceLastBackup >= 3) {
    return {
      kind: 'backup_nudge',
      tipId: 'nudge_backup',
      title: 'Keep a Fresh Backup',
      body:
        input.daysSinceLastBackup === null
          ? 'No company backup has been saved yet. Take a quick backup to keep your books safe.'
          : `It has been ${input.daysSinceLastBackup} days since your last backup. Save a fresh copy now.`,
      shortcutIds: ['backup_now'],
      targetView: 'backupRestore',
      offerDisableAfterDismiss
    };
  }

  // Priority (b): Upcoming statutory due date
  if (input.upcomingDueNotice) {
    return {
      kind: 'compliance_nudge',
      tipId: 'nudge_compliance',
      title: input.upcomingDueNotice.title,
      body: resolveDynamicShortcutText(input.upcomingDueNotice.body),
      shortcutIds: [],
      targetView: input.upcomingDueNotice.targetView,
      offerDisableAfterDismiss
    };
  }

  // Priority (c): What's new after app or statutory pack update
  if (input.whatsNewNotice) {
    return {
      kind: 'whats_new',
      tipId: 'nudge_whats_new',
      title: input.whatsNewNotice.title,
      body: resolveDynamicShortcutText(input.whatsNewNotice.body),
      shortcutIds: [],
      targetView: input.whatsNewNotice.targetView,
      offerDisableAfterDismiss
    };
  }

  // Priority (d): Next unseen rotating tip (pack-delivered tips + 60 bundled offline tips)
  const catalog = [...(input.packDeliveredTips || []), ...OFFLINE_SPOTLIGHT_TIPS];
  const eligible = catalog.filter(
    (t) => !t.requiresFeature || enabledFeatures.has(t.requiresFeature)
  );
  if (eligible.length === 0) return null;

  const seenSet = new Set(state.seenTipIds);
  const nextTip = eligible.find((t) => !seenSet.has(t.id)) || eligible[0];

  return {
    kind: 'feature_tip',
    tipId: nextTip.id,
    title: nextTip.title,
    body: resolveDynamicShortcutText(nextTip.body),
    shortcutIds: nextTip.shortcutIds,
    targetView: nextTip.targetView,
    offerDisableAfterDismiss
  };
}

export function recordSpotlightDismissal(state: SpotlightState, todayIso: string): SpotlightState {
  return {
    ...state,
    lastSpotlightDate: todayIso,
    consecutiveDismissals: state.consecutiveDismissals + 1
  };
}

export function recordSpotlightAccepted(state: SpotlightState, todayIso: string, tipId: string): SpotlightState {
  const seen = state.seenTipIds.includes(tipId) ? state.seenTipIds : [...state.seenTipIds, tipId];
  return {
    ...state,
    lastSpotlightDate: todayIso,
    seenTipIds: seen,
    consecutiveDismissals: 0
  };
}
