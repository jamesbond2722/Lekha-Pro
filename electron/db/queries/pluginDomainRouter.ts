/**
 * pluginDomainRouter.ts
 * ---------------------------------------------------------------------------
 * Isolated query router for Batch 5 plugin queries. Never touches
 * `gstDomainRouter.ts` (Batch 1/2) or `statutoryDomainRouter.ts` (Batch 4)
 * per spec Sec 3.12 cross-batch isolation.
 *
 * Query names handled:
 *   pluginList            (read)
 *   pluginInstall         (write, validated)
 *   pluginUninstall       (write)
 *   pluginToggle          (write)
 *   pluginRun             (read-only DB connection, bounded)
 *   pluginRunHistory      (read)
 *   pluginBuildPrompt     (read, deterministic)
 *   pluginSavePrompt      (write, audit)
 * ---------------------------------------------------------------------------
 */
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import type { Database as SqliteDatabase } from 'better-sqlite3';
import { validatePlugin } from '../../engine/plugin/pluginValidator';
import { runPlugin } from '../../engine/plugin/pluginRunner';
import { buildPluginPrompt, type BuildPromptArgs } from '../../engine/plugin/pluginPromptBuilder';
import type {
  PluginCapability,
  PluginManifest,
  PluginRow,
  PluginRunOptions,
  PluginRunResult,
} from '../../../src/shared/pluginTypes';

export interface PluginRouterContext {
  db: SqliteDatabase;
  /** Absolute path to the current company's `.lekha` file (for read-only reconnect). */
  dbPath: string;
  performedBy: string;
}

/** Dispatch a plugin domain query. Throws for unknown names. */
export function executePluginDomainQuery(
  ctx: PluginRouterContext,
  queryName: string,
  params?: unknown,
): unknown {
  const { db, dbPath, performedBy } = ctx;
  switch (queryName) {
    case 'pluginList':
      return listPlugins(db);
    case 'pluginValidate':
      return validatePlugin((params as { rawPayload?: string })?.rawPayload ?? '');
    case 'pluginInstall':
      return installPlugin(ctx, params as { rawPayload: string });
    case 'pluginUninstall':
      return uninstallPlugin(ctx, params as { pluginId: string });
    case 'pluginToggle':
      return togglePlugin(ctx, params as { pluginId: string; isEnabled: boolean });
    case 'pluginRun':
      return runOnePlugin(ctx, params as { pluginId: string; parameters?: Record<string, string | number> });
    case 'pluginRunHistory':
      return runHistory(db, params as { pluginId?: string; limit?: number });
    case 'pluginBuildPrompt':
      return buildPluginPrompt(params as BuildPromptArgs);
    case 'pluginSavePrompt':
      return savePrompt(ctx, params as { pluginId?: string; promptText: string; kind: 'scaffold' | 'fix_error' | 'extend' });
    default:
      throw new Error(`[pluginDomainRouter] Unknown query name: ${queryName}`);
  }
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

function listPlugins(db: SqliteDatabase): PluginRow[] {
  const rows = db.prepare(
    `SELECT id, name, version, author, description, capability, payload_json,
            payload_hash, installed_at, installed_by, is_enabled,
            last_run_at, last_run_status
     FROM user_plugins ORDER BY installed_at DESC`,
  ).all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    version: String(r.version),
    author: (r.author as string | null) ?? null,
    description: (r.description as string | null) ?? null,
    capability: r.capability as PluginCapability,
    payloadJson: String(r.payload_json),
    payloadHash: String(r.payload_hash),
    installedAt: String(r.installed_at),
    installedBy: (r.installed_by as string | null) ?? null,
    isEnabled: Number(r.is_enabled) === 1,
    lastRunAt: (r.last_run_at as string | null) ?? null,
    lastRunStatus: (r.last_run_status as PluginRunResult['status'] | null) ?? null,
  }));
}

function installPlugin(ctx: PluginRouterContext, p: { rawPayload: string }): {
  ok: boolean;
  pluginId?: string;
  issues?: ReturnType<typeof validatePlugin>['issues'];
  error?: string;
} {
  const validation = validatePlugin(p.rawPayload);
  if (!validation.ok || !validation.manifest) {
    return { ok: false, issues: validation.issues, error: 'Validation failed.' };
  }
  const manifest = validation.manifest;
  const now = new Date().toISOString();
  const id = `plug_${randomUUID()}`;
  try {
    ctx.db.prepare(
      `INSERT INTO user_plugins
         (id, name, version, author, description, capability, payload_json,
          payload_hash, installed_at, installed_by, is_enabled, last_run_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'never')`,
    ).run(
      id, manifest.name, manifest.version,
      manifest.author ?? null, manifest.description ?? null,
      manifest.capability,
      JSON.stringify(manifest),
      validation.payloadHash, now, ctx.performedBy,
    );
    return { ok: true, pluginId: id };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

function uninstallPlugin(ctx: PluginRouterContext, p: { pluginId: string }): { ok: boolean } {
  ctx.db.prepare('DELETE FROM user_plugins WHERE id = ?').run(p.pluginId);
  return { ok: true };
}

function togglePlugin(
  ctx: PluginRouterContext,
  p: { pluginId: string; isEnabled: boolean },
): { ok: boolean } {
  ctx.db.prepare('UPDATE user_plugins SET is_enabled = ? WHERE id = ?')
    .run(p.isEnabled ? 1 : 0, p.pluginId);
  return { ok: true };
}

async function runOnePlugin(
  ctx: PluginRouterContext,
  p: { pluginId: string; parameters?: Record<string, string | number> },
): Promise<PluginRunResult> {
  const row = ctx.db.prepare(
    `SELECT id, name, version, payload_json, is_enabled FROM user_plugins WHERE id = ?`,
  ).get(p.pluginId) as { id: string; name: string; version: string; payload_json: string; is_enabled: number } | undefined;

  if (!row) {
    return {
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: 0, rowCount: 0, error: 'Plugin not found.',
    };
  }
  if (row.is_enabled !== 1) {
    return {
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: 0, rowCount: 0, error: 'Plugin is disabled.',
    };
  }

  const manifest = JSON.parse(row.payload_json) as PluginManifest;
  // Re-validate on every run  -  defends against DB tampering.
  const recheck = validatePlugin(row.payload_json);
  if (!recheck.ok || !recheck.manifest) {
    return {
      status: 'error', rows: [], truncated: false, timedOut: false,
      durationMs: 0, rowCount: 0, error: 'Plugin failed re-validation; disable and reinstall.',
    };
  }

  const runOptions: PluginRunOptions = {
    pluginId: row.id,
    dbPath: ctx.dbPath,
    parameters: p.parameters,
    performedBy: ctx.performedBy,
  };
  const result = await runPlugin(runOptions, manifest);

  // Persist run history + update last_run_*.
  const startedAt = new Date().toISOString();
  const runId = `run_${randomUUID()}`;
  ctx.db.prepare(
    `INSERT INTO plugin_runs
       (id, plugin_id, started_at, duration_ms, row_count, truncated,
        timed_out, status, error_message, performed_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    runId, row.id, startedAt, result.durationMs, result.rowCount,
    result.truncated ? 1 : 0, result.timedOut ? 1 : 0, result.status,
    result.error ?? null, ctx.performedBy,
  );
  ctx.db.prepare(
    `UPDATE user_plugins SET last_run_at = ?, last_run_status = ? WHERE id = ?`,
  ).run(startedAt, result.status, row.id);

  return result;
}

function runHistory(
  db: SqliteDatabase,
  p: { pluginId?: string; limit?: number },
): Array<Record<string, unknown>> {
  const limit = Math.max(1, Math.min(200, p.limit ?? 50));
  if (p.pluginId) {
    return db.prepare(
      `SELECT * FROM plugin_runs WHERE plugin_id = ? ORDER BY started_at DESC LIMIT ?`,
    ).all(p.pluginId, limit) as Array<Record<string, unknown>>;
  }
  return db.prepare(
    `SELECT * FROM plugin_runs ORDER BY started_at DESC LIMIT ?`,
  ).all(limit) as Array<Record<string, unknown>>;
}

function savePrompt(
  ctx: PluginRouterContext,
  p: { pluginId?: string; promptText: string; kind: 'scaffold' | 'fix_error' | 'extend' },
): { ok: boolean; promptId: string } {
  const id = `prm_${randomUUID()}`;
  const hash = createHash('sha256').update(p.promptText).digest('hex');
  ctx.db.prepare(
    `INSERT INTO plugin_prompts_history
       (id, plugin_id, prompt_text, prompt_hash, generated_at, generated_by, kind)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id, p.pluginId ?? null, p.promptText, hash,
    new Date().toISOString(), ctx.performedBy, p.kind,
  );
  return { ok: true, promptId: id };
}
