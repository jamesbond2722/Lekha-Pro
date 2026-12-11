/**
 * pluginPromptBuilder.ts (src/shared)
 * ---------------------------------------------------------------------------
 * Batch 7: moved from electron/engine/plugin/ to src/shared/ per spec.
 * Behaviour unchanged â€” deterministic prompt builder, no eval, no network.
 *
 * The old path electron/engine/plugin/pluginPromptBuilder.ts is now a shim
 * re-exporting from here.
 * ---------------------------------------------------------------------------
 */
import type { PluginManifest, PromptKind, ValidationIssue } from './pluginTypes';

const SYSTEM_HEADER = [
  '# LekhaPro Declarative Plugin Prompt',
  '',
  'You are helping author a LekhaPro plugin. LekhaPro plugins are STRICTLY',
  'declarative `.lekhaplugin.json` payloads. They contain NO JavaScript, NO',
  'executable code, NO network calls, and are limited to four capabilities:',
  '`custom_report`, `voucher_rule`, `dashboard_kpi`, `export_template`.',
  '',
  'Return ONLY the JSON object â€” no prose, no code fences, no comments.',
  'The object must conform to `schemaVersion: "1.0"` and match the capability',
  'schema exactly.',
  '',
].join('\n');

function escapeFences(json: string): string {
  return json.replace(/```/g, '\\u0060\\u0060\\u0060');
}

function stringifyPretty(value: unknown): string {
  return escapeFences(JSON.stringify(value, null, 2));
}

export interface BuildPromptArgs {
  kind: PromptKind;
  userIdea?: string;
  manifest?: PluginManifest | null;
  rawJson?: string;
  issues?: ValidationIssue[];
  errorMessage?: string;
  runtimeError?: string;
}

export function buildPluginPrompt(args: BuildPromptArgs): string {
  const parts: string[] = [SYSTEM_HEADER];
  if (args.kind === 'scaffold') {
    parts.push('## Task: Scaffold a new plugin');
    parts.push('');
    parts.push('User idea:');
    parts.push('```text');
    parts.push((args.userIdea ?? '').replace(/```/g, '` ` `'));
    parts.push('```');
    parts.push('');
    parts.push('Return a `.lekhaplugin.json` object for the closest matching capability.');
    return parts.join('\n');
  }
  if (args.kind === 'fix_error') {
    parts.push('## Task: Fix a failing plugin');
    parts.push('');
    if (args.manifest) {
      parts.push('### Current plugin JSON');
      parts.push('```json');
      parts.push(stringifyPretty(args.manifest));
      parts.push('```');
      parts.push('');
    } else if (args.rawJson) {
      parts.push('### Current plugin JSON (raw)');
      parts.push('```json');
      parts.push(escapeFences(args.rawJson));
      parts.push('```');
      parts.push('');
    } else {
      parts.push('# missing-context: no plugin JSON was supplied');
      parts.push('');
    }
    if (args.issues && args.issues.length > 0) {
      parts.push('### Validator errors');
      for (const i of args.issues) parts.push(`- [${i.severity}] ${i.code} at ${i.path}: ${i.message}`);
      parts.push('');
    }
    if (args.errorMessage) {
      parts.push('### Error message');
      parts.push('```text');
      parts.push(args.errorMessage.replace(/```/g, '` ` `'));
      parts.push('```');
      parts.push('');
    }
    if (args.runtimeError) {
      parts.push('### Runtime error');
      parts.push('```text');
      parts.push(args.runtimeError.replace(/```/g, '` ` `'));
      parts.push('```');
      parts.push('');
    }
    parts.push('Return the corrected `.lekhaplugin.json` object only.');
    return parts.join('\n');
  }
  // extend
  parts.push('## Task: Extend an existing plugin');
  parts.push('');
  if (args.manifest) {
    parts.push('### Current plugin JSON');
    parts.push('```json');
    parts.push(stringifyPretty(args.manifest));
    parts.push('```');
    parts.push('');
  } else {
    parts.push('# missing-context: no plugin JSON was supplied');
    parts.push('');
  }
  parts.push('Requested extension:');
  parts.push('```text');
  parts.push((args.userIdea ?? '').replace(/```/g, '` ` `'));
  parts.push('```');
  parts.push('');
  parts.push('Return the updated `.lekhaplugin.json` object only.');
  return parts.join('\n');
}