/**
 * electron/engine/plugin/pluginFailureGuard.ts
 * ---------------------------------------------------------------------------
 * Phase 3B Plugin Resilience Guard (Section 5 Item 13 / F4.5 / PG1):
 *   - Tracks consecutive run failures per plugin in `plugin_runs`.
 *   - Automatically switches off (`is_enabled = 0`) any plugin that fails
 *     3 times in a row and returns a calm plain-English notice so the user
 *     is never blocked by repeated errors.
 * ---------------------------------------------------------------------------
 */

import type { SqliteDatabase } from '../../db/types';

export const MAX_CONSECUTIVE_PLUGIN_FAILURES = 3;

export interface PluginFailureEvaluation {
  consecutiveFailures: number;
  autoDisabled: boolean;
  notice?: string;
}

export function evaluateAndGuardPluginFailures(
  db: SqliteDatabase,
  pluginId: string,
  pluginName: string,
  threshold: number = MAX_CONSECUTIVE_PLUGIN_FAILURES,
): PluginFailureEvaluation {
  const recentRuns = db
    .prepare(
      `SELECT status FROM plugin_runs
       WHERE plugin_id = ?
       ORDER BY started_at DESC
       LIMIT ?`,
    )
    .all(pluginId, threshold) as Array<{ status: string }>;

  let consecutiveFailures = 0;
  for (const r of recentRuns) {
    if (r.status === 'error' || r.status === 'timed_out') {
      consecutiveFailures += 1;
    } else {
      break;
    }
  }

  if (consecutiveFailures >= threshold) {
    db.prepare('UPDATE user_plugins SET is_enabled = 0 WHERE id = ?').run(pluginId);
    return {
      consecutiveFailures,
      autoDisabled: true,
      notice: `Add-on "${pluginName}" was automatically switched off after ${consecutiveFailures} consecutive errors. Your accounting data is safe.`,
    };
  }

  return {
    consecutiveFailures,
    autoDisabled: false,
  };
}
