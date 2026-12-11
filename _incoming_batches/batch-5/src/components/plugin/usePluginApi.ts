/**
 * usePluginApi.ts
 * ---------------------------------------------------------------------------
 * Adapter hook binding `pluginService` (which wraps `window.api.*`) to the
 * prop shapes every Batch-5 UI component expects. Single wiring point.
 *
 * Also provides the two cross-cutting flows the spec calls out:
 *  - `copyErrorPrompt(pluginId, error)` â€” builds a deterministic `fix_error`
 *    prompt via the router and copies it to the clipboard.
 *  - `buildPrompt(args)` â€” delegates to the router's `pluginBuildPrompt`.
 *
 * All returned functions are `useCallback`-stable so child components do not
 * re-render on parent re-renders.
 * ---------------------------------------------------------------------------
 */
import { useCallback, useMemo } from 'react';
import { pluginService } from '../../services/pluginService';
import type {
  PluginRow,
  PluginRunResult,
  PromptKind,
  ValidationIssue,
  ValidationResult,
} from '../../../shared/pluginTypes';

export interface PluginApi {
  list: () => Promise<PluginRow[]>;
  validate: (rawPayload: string) => Promise<ValidationResult>;
  install: (rawPayload: string) => Promise<{
    ok: boolean;
    pluginId?: string;
    issues?: ValidationIssue[];
    error?: string;
  }>;
  uninstall: (pluginId: string) => Promise<{ ok: boolean }>;
  toggle: (pluginId: string, isEnabled: boolean) => Promise<{ ok: boolean }>;
  run: (pluginId: string, parameters?: Record<string, string | number>) => Promise<PluginRunResult>;
  runHistory: (pluginId?: string, limit?: number) => Promise<Array<Record<string, unknown>>>;
  buildPrompt: (args: {
    kind: PromptKind;
    userIdea?: string;
    manifestJson?: string;
    errorMessage?: string;
  }) => Promise<string>;
  savePrompt: (promptText: string, kind: PromptKind, pluginId?: string) => Promise<void>;
  /** High-level helper: build a `fix_error` prompt for a failing run + copy it. */
  copyErrorPrompt: (pluginId: string, error: string) => Promise<void>;
}

export function usePluginApi(): PluginApi {
  const list = useCallback(() => pluginService.list(), []);

  const validate = useCallback(
    (rawPayload: string) => pluginService.validate(rawPayload),
    [],
  );

  const install = useCallback(
    (rawPayload: string) => pluginService.install(rawPayload),
    [],
  );

  const uninstall = useCallback(
    (pluginId: string) => pluginService.uninstall(pluginId),
    [],
  );

  const toggle = useCallback(
    (pluginId: string, isEnabled: boolean) => pluginService.toggle(pluginId, isEnabled),
    [],
  );

  const run = useCallback(
    (pluginId: string, parameters?: Record<string, string | number>) =>
      pluginService.run(pluginId, parameters),
    [],
  );

  const runHistory = useCallback(
    (pluginId?: string, limit?: number) => pluginService.runHistory(pluginId, limit),
    [],
  );

  const buildPrompt = useCallback(
    async (args: {
      kind: PromptKind;
      userIdea?: string;
      manifestJson?: string;
      errorMessage?: string;
    }): Promise<string> => {
      // The router accepts the same args shape as `BuildPromptArgs`. We pass
      // through verbatim so the prompt builder in `pluginPromptBuilder.ts`
      // remains the single source of truth.
      return pluginService.buildPrompt({
        kind: args.kind,
        userIdea: args.userIdea,
        rawJson: args.manifestJson,
        errorMessage: args.errorMessage,
      });
    },
    [],
  );

  const savePrompt = useCallback(
    async (promptText: string, kind: PromptKind, pluginId?: string): Promise<void> => {
      await pluginService.savePrompt(promptText, kind, pluginId);
    },
    [],
  );

  const copyErrorPrompt = useCallback(
    async (pluginId: string, error: string): Promise<void> => {
      // Fetch the current plugin's raw JSON from the list cache is not safe
      // here (no cache guarantee), so we build the fix prompt from the error
      // alone + the plugin id; the router embeds the plugin's stored JSON.
      const prompt = await pluginService.buildPrompt({
        kind: 'fix_error',
        runtimeError: error,
        pluginId,
      });
      try {
        await navigator.clipboard.writeText(prompt);
      } catch {
        // Clipboard unavailable â€” caller may surface a toast. Silent fallback
        // is safer than throwing in the error-handling path.
      }
    },
    [],
  );

  return useMemo<PluginApi>(() => ({
    list, validate, install, uninstall, toggle, run, runHistory,
    buildPrompt, savePrompt, copyErrorPrompt,
  }), [
    list, validate, install, uninstall, toggle, run, runHistory,
    buildPrompt, savePrompt, copyErrorPrompt,
  ]);
}
