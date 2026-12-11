import { describe, expect, it } from 'vitest';
import { buildPluginPrompt } from '../../src/shared/pluginPromptBuilder';
import { PLUGIN_DATA_DICTIONARY } from '../../src/shared/pluginDictionary';
import { ALLOWED_PLUGIN_TABLES } from '../../electron/engine/plugin/pluginSqlGuard';
import { evaluateSafeExpression } from '../../src/shared/safeExpressionEval';
import { STARTER_PLUGIN_LIBRARY } from '../../src/shared/starterPluginLibrary';
import { validatePlugin } from '../../electron/engine/plugin/pluginValidator';

describe('Batch 8A: Privacy-Safe AI Brief & Data Dictionary completeness', () => {
  it('documents only tables present in ALLOWED_PLUGIN_TABLES', () => {
    for (const tbl of PLUGIN_DATA_DICTIONARY) {
      expect(ALLOWED_PLUGIN_TABLES.has(tbl.table)).toBe(true);
      expect(tbl.columns.length).toBeGreaterThan(0);
    }
  });

  it('never leaks company ledger names unless ledgerNamesOptIn is explicitly supplied', () => {
    const promptDefault = buildPluginPrompt({
      kind: 'scaffold',
      userIdea: 'Monthly sales summary',
    });
    expect(promptDefault).toContain('PART 1');
    expect(promptDefault).toContain('PART 2');
    expect(promptDefault).not.toContain('Secret VIP Customer Pvt Ltd');

    const promptWithOptIn = buildPluginPrompt({
      kind: 'scaffold',
      userIdea: 'Monthly sales summary',
      ledgerNamesOptIn: ['Secret VIP Customer Pvt Ltd'],
    });
    expect(promptWithOptIn).toContain('Secret VIP Customer Pvt Ltd');
  });
});

describe('Batch 8B: Safe Expression Evaluator (No eval / No Function)', () => {
  it('evaluates arithmetic, conditionals, and rupees() helper safely', () => {
    const row = { taxable_paise: 100000, tax_paise: 18000, discount_pct: 12 };
    expect(evaluateSafeExpression('taxable_paise + tax_paise', row)).toBe(118000);
    expect(evaluateSafeExpression('if(discount_pct > 10, 1, 0)', row)).toBe(1);
    expect(evaluateSafeExpression('rupees(250.5)', row)).toBe(25050);
    expect(evaluateSafeExpression('round(taxable_paise / 3)', row)).toBe(33333);
  });

  it('blocks prototype access and disallowed function calls', () => {
    expect(() => evaluateSafeExpression('constructor', {})).toThrow();
    expect(() => evaluateSafeExpression('__proto__', {})).toThrow();
    expect(() => evaluateSafeExpression('eval(1)', {})).toThrow();
  });
});

describe('Batch 8D: All 10 Starter Plugins pass strict security & schema validation', () => {
  it('validates all 10 starter plugins without errors', () => {
    expect(STARTER_PLUGIN_LIBRARY).toHaveLength(10);
    for (const entry of STARTER_PLUGIN_LIBRARY) {
      const res = validatePlugin(JSON.stringify(entry.manifest));
      expect(res.ok, `Plugin "${entry.manifest.name}" failed: ${JSON.stringify(res.issues)}`).toBe(true);
    }
  });
});
