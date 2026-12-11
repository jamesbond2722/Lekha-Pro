/**
 * pluginService.ts
 * ---------------------------------------------------------------------------
 * Renderer-side service for Batch 5 plugin queries. Every method goes through
 * the shared `runDbQuery` helper (src/services/dbBridge.ts) so React
 * components never call IPC directly.
 *
 * Errors surface as typed `PluginServiceError` for calm inline messages.
 * ---------------------------------------------------------------------------
 */
import { runDbQuery } from './dbBridge';
import type {
  PluginRow,
  PluginRunResult,
  PromptKind,
  ValidationIssue,
  ValidationResult,
} from '../shared/pluginTypes';

export class PluginServiceError extends Error {
  readonly kind: string;
  constructor(kind: string, message: string) {
    super(message);
    this.name = 'PluginServiceError';
    this.kind = kind;
  }
}

async function wrap<T>(kind: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new PluginServiceError(kind, (e as Error).message);
  }
}

export const pluginService = {
  list: () => wrap('pluginList', () => runDbQuery<PluginRow[]>('pluginList')),

  validate: (rawPayload: string) =>
    wrap('pluginValidate', () => runDbQuery<ValidationResult>('pluginValidate', { rawPayload })),

  install: (rawPayload: string) =>
    wrap('pluginInstall', () =>
      runDbQuery<{
        ok: boolean;
        pluginId?: string;
        issues?: ValidationIssue[];
        error?: string;
      }>('pluginInstall', { rawPayload }),
    ),

  uninstall: (pluginId: string) =>
    wrap('pluginUninstall', () => runDbQuery<{ ok: boolean }>('pluginUninstall', { pluginId })),

  toggle: (pluginId: string, isEnabled: boolean) =>
    wrap('pluginToggle', () =>
      runDbQuery<{ ok: boolean }>('pluginToggle', { pluginId, isEnabled }),
    ),

  run: (pluginId: string, parameters?: Record<string, string | number>) =>
    wrap('pluginRun', () => runDbQuery<PluginRunResult>('pluginRun', { pluginId, parameters })),

  runHistory: (pluginId?: string, limit?: number) =>
    wrap('pluginRunHistory', () =>
      runDbQuery<Array<Record<string, unknown>>>('pluginRunHistory', { pluginId, limit }),
    ),

  buildPrompt: (args: Record<string, unknown>) =>
    wrap('pluginBuildPrompt', () => runDbQuery<string>('pluginBuildPrompt', args)),

  savePrompt: (promptText: string, kind: PromptKind, pluginId?: string) =>
    wrap('pluginSavePrompt', () =>
      runDbQuery<{ ok: boolean; promptId: string }>('pluginSavePrompt', {
        pluginId,
        promptText,
        kind,
      }),
    ),
};
