import type { PluginManifest, PromptKind, ValidationIssue } from './pluginTypes';
import { formatDataDictionaryMarkdown } from './pluginDictionary';
import { formatWorkedExamplesMarkdown } from './pluginExamples';

export interface BuildPromptArgs {
  kind: PromptKind;
  userIdea?: string;
  manifest?: PluginManifest | null;
  rawJson?: string;
  issues?: ValidationIssue[];
  errorMessage?: string;
  runtimeError?: string;
  includeStructureHints?: boolean;
  ledgerNamesOptIn?: string[];
}

function escapeFences(json: string): string {
  return json.replace(/```/g, '\u0060\u0060\u0060');
}

function stringifyPretty(value: unknown): string {
  return escapeFences(JSON.stringify(value, null, 2));
}

export function buildAiBriefPart1(opts: { includeStructureHints?: boolean; ledgerNamesOptIn?: string[] } = {}): string {
  const sections: string[] = [
    '# PART 1 — HOW LEKHAPRO WORKS (DO NOT EDIT)',
    '',
    '## 1. Golden Accounting & Security Rules',
    '- LekhaPro is an offline Indian double-entry accounting & GST desktop app backed by SQLite.',
    '- **Money**: ALL money columns (`*_paise`) are INTEGER paise (`1 rupee = 100 paise`). Never use floating-point decimals for money.',
    '- **Quantities**: ALL quantity columns (`*_milli`) are INTEGER thousandths (`1 unit = 1000`).',
    '- **Vouchers**: Posted vouchers are never deleted; always filter `WHERE is_cancelled = 0 AND is_optional = 0` in reports.',
    '- **Safety**: Plugins are strictly declarative JSON (`schemaVersion: "1.1"` or `"1.0"`). No JavaScript, no `eval`, no network calls, max 64 KB, max 5,000 rows, max 3 seconds timeout.',
    '- **Allowed Capabilities**: `custom_report`, `voucher_rule`, `dashboard_kpi`, `export_template`, `reminder_rule`, `import_mapper`, `gst_check`.',
    '',
    formatDataDictionaryMarkdown(),
    formatWorkedExamplesMarkdown(),
    '## 4. Output Rules & Self-Check for AI',
    '1. Reply with **ONLY** the valid JSON object inside a single ```json code block.',
    '2. If any requirement is ambiguous, ask up to 3 brief questions before generating JSON.',
    '3. Never invent table or column names; use ONLY columns from the Data Dictionary above.',
    '4. Never include SQL comments (`--` or `/* */`) or semicolons (`;`).',
    '5. Always include plain-English `"whatItDoes"` and `"dataItReads"` fields at the top level.',
    '',
  ];

  if (opts.includeStructureHints !== false) {
    sections.push('## 5. Standard Voucher Types & Ledger Groups');
    sections.push('- Voucher Types: `Sales`, `Purchase`, `Receipt`, `Payment`, `Journal`, `Contra`, `Credit Note`, `Debit Note`');
    sections.push('- Account Groups: `Sundry Debtors`, `Sundry Creditors`, `Sales Accounts`, `Purchase Accounts`, `Cash-in-Hand`, `Bank Accounts`, `Duties & Taxes`, `Direct Expenses`, `Indirect Expenses`');
    sections.push('');
  }

  if (opts.ledgerNamesOptIn && opts.ledgerNamesOptIn.length > 0) {
    sections.push('## 6. Company Ledger Names (User Opt-In)');
    sections.push(opts.ledgerNamesOptIn.slice(0, 100).join(', '));
    sections.push('');
  }

  return sections.join('\n');
}

export function buildPluginPrompt(args: BuildPromptArgs): string {
  const part1 = buildAiBriefPart1({
    includeStructureHints: args.includeStructureHints,
    ledgerNamesOptIn: args.ledgerNamesOptIn,
  });

  const part2: string[] = ['# PART 2 — WHAT I WANT', ''];

  if (args.kind === 'scaffold') {
    part2.push('## Task: Create a new LekhaPro plugin');
    part2.push(args.userIdea?.trim() || '(Describe the report, reminder, KPI, or rule you want here)');
    return `${part1}
---

${part2.join('\n')}`;
  }

  if (args.kind === 'fix_error') {
    part2.push('## Task: Fix a failing LekhaPro plugin');
    if (args.manifest) {
      part2.push('### Current Plugin JSON');
      part2.push('```json');
      part2.push(stringifyPretty(args.manifest));
      part2.push('```');
    } else if (args.rawJson) {
      part2.push('### Current Plugin JSON');
      part2.push('```json');
      part2.push(escapeFences(args.rawJson));
      part2.push('```');
    }
    if (args.issues && args.issues.length > 0) {
      part2.push('### Validator Errors');
      for (const i of args.issues) {
        part2.push(`- [${i.severity}] ${i.code} at ${i.path}: ${i.message}`);
      }
    }
    if (args.errorMessage) {
      part2.push(`### Error Message
${args.errorMessage}`);
    }
    if (args.runtimeError) {
      part2.push(`### Runtime Error
${args.runtimeError}`);
    }
    return `${part1}
---

${part2.join('\n')}`;
  }

  part2.push('## Task: Change / Extend an existing LekhaPro plugin');
  if (args.manifest) {
    part2.push('### Existing Plugin JSON');
    part2.push('```json');
    part2.push(stringifyPretty(args.manifest));
    part2.push('```');
  } else if (args.rawJson) {
    part2.push('### Existing Plugin JSON');
    part2.push('```json');
    part2.push(escapeFences(args.rawJson));
    part2.push('```');
  }
  part2.push('### Requested Changes');
  part2.push(args.userIdea?.trim() || '(Describe what to change)');
  return `${part1}
---

${part2.join('\n')}`;
}
