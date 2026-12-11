/**
 * pluginPromptBuilder.ts
 * ---------------------------------------------------------------------------
 * Deterministic prompt strings for "Copy Error Back to AI to Fix" and
 * "Scaffold a new plugin from this idea". Every prompt is reproducible â€” the
 * same inputs produce the same output byte-for-byte â€” so users can diff two
 * prompts or paste them into a fresh AI chat safely.
 *
 * No eval, no runtime templating engine, no user-controlled string
 * interpolation without escaping. All plugin JSON is embedded as a JSON code
 * block with the fence markers escaped.
 * ---------------------------------------------------------------------------
 */
import type {
  PluginManifest,
  PromptKind,
  ValidationIssue,
} from '../../../src/shared/pluginTypes';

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
  // Prevent ``` inside a JSON string from prematurely closing the fenced block.
  return json.replace(/```/g, '\\u0060\\u0060\\u0060');
}

function stringifyPretty(value: unknown): string {
  return escapeFences(JSON.stringify(value, null, 2));
}

export interface BuildPromptArgs {
  kind: PromptKind;
  /** Scaffold: the user's idea. Fix: the failing plugin. Extend: existing plugin. */
  userIdea?: string;
  manifest?: PluginManifest | null;
  rawJson?: string;
  issues?: ValidationIssue[];
  errorMessage?: string;
  runtimeError?: string;
}

/**
 * Build a deterministic prompt string. Never throws â€” bad inputs produce a
 * best-effort prompt with a `# missing-context` note.
 */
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
      for (const i of args.issues) {
        parts.push(`- [${i.severity}] ${i.code} at ${i.path}: ${i.message}`);
      }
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
