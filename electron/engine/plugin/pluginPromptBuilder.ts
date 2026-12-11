/**
 * pluginPromptBuilder.ts (shim)
 * ---------------------------------------------------------------------------
 * Batch 7: moved to src/shared/pluginPromptBuilder.ts. This shim re-exports
 * the same public surface so existing imports resolve unchanged.
 * ---------------------------------------------------------------------------
 */
export { buildPluginPrompt } from '../../../src/shared/pluginPromptBuilder';
export type { BuildPromptArgs } from '../../../src/shared/pluginPromptBuilder';