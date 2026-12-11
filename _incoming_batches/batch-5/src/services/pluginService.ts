/**
 * pluginService.ts
 * ---------------------------------------------------------------------------
 * Renderer-side service for Batch 5 plugin queries. Wraps `window.api.*` so
 * React components never call IPC directly (spec Â§3.3 boundary).
 *
 * Errors surface as typed `PluginServiceError` for calm inline messages.
 * ---------------------------------------------------------------------------
 */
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

interface WindowApi {
  pluginList: () => Promise<PluginRow[]>;
  pluginValidate: (rawPayload: string) => Promise<ValidationResult>;
  pluginInstall: (rawPayload: string) => Promise<{
    ok: boolean;
    pluginId?: string;
    issues?: ValidationIssue[];
    error?: string;
  }>;
  pluginUninstall: (pluginId: string) => Promise<{ ok: boolean }>;
  pluginToggle: (pluginId: string, isEnabled: boolean) => Promise<{ ok: boolean }>;
  pluginRun: (
    pluginId: string,
    parameters?: Record<string, string | number>,
  ) => Promise<PluginRunResult>;
  pluginRunHistory: (
    pluginId?: string,
    limit?: number,
  ) => Promise<Array<Record<string, unknown>>>;
  pluginBuildPrompt: (args: Record<string, unknown>) => Promise<string>;
  pluginSavePrompt: (
    promptText: string,
    kind: PromptKind,
    pluginId?: string,
  ) => Promise<{ ok: boolean; promptId: string }>;
}

function getApi(): WindowApi {
  const api = (window as unknown as { api?: WindowApi }).api;
  if (!api) {
    throw new PluginServiceError(
      'NO_API',
      'window.api is not available. Check preload.cjs.',
    );
  }
  return api;
}

async function wrap<T>(kind: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw new PluginServiceError(kind, (e as Error).message);
  }
}

export const pluginService = {
  list: () => wrap('pluginList', () => getApi().pluginList()),
  validate: (rawPayload: string) =>
    wrap('pluginValidate', () => getApi().pluginValidate(rawPayload)),
  install: (rawPayload: string) =>
    wrap('pluginInstall', () => getApi().pluginInstall(rawPayload)),
  uninstall: (pluginId: string) =>
    wrap('pluginUninstall', () => getApi().pluginUninstall(pluginId)),
  toggle: (pluginId: string, isEnabled: boolean) =>
    wrap('pluginToggle', () => getApi().pluginToggle(pluginId, isEnabled)),
  run: (pluginId: string, parameters?: Record<string, string | number>) =>
    wrap('pluginRun', () => getApi().pluginRun(pluginId, parameters)),
  runHistory: (pluginId?: string, limit?: number) =>
    wrap('pluginRunHistory', () => getApi().pluginRunHistory(pluginId, limit)),
  buildPrompt: (args: Record<string, unknown>) =>
    wrap('pluginBuildPrompt', () => getApi().pluginBuildPrompt(args)),
  savePrompt: (promptText: string, kind: PromptKind, pluginId?: string) =>
    wrap('pluginSavePrompt', () => getApi().pluginSavePrompt(promptText, kind, pluginId)),
};
