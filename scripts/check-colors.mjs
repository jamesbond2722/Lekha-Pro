#!/usr/bin/env node
/**
 * Colour ratchet.
 *
 * Every screen must eventually use the semantic classes (bg-surface, text-fg,
 * border-line ...) so a theme changes the whole app. Until that sweep finishes,
 * this script records how many hard-coded colours exist and FAILS when the
 * number goes up. The budget may only ever be lowered.
 *
 *   node scripts/check-colors.mjs            check against the budget
 *   node scripts/check-colors.mjs --update   record a lower count after a sweep
 *
 * src/theme/ is exempt: that is where colours are allowed to live.
 */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const THEME_DIR = join(SRC, 'theme');
const BUDGET_FILE = join(ROOT, 'scripts', 'color-budget.json');

const PALETTE_NAMES = [
  'slate', 'gray', 'zinc', 'neutral', 'stone', 'red', 'orange', 'amber',
  'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue',
  'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'
];
const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const PALETTE_RE = new RegExp(`\\b(?:${PALETTE_NAMES.join('|')})-(?:${SHADES.join('|')})\\b`, 'g');
const HEX_RE = /#[0-9a-fA-F]{3,8}\b/g;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full === THEME_DIR) continue;
      walk(full, out);
    } else if (/\.(tsx?|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function usesIn(text) {
  return (text.match(PALETTE_RE) || []).length + (text.match(HEX_RE) || []).length;
}

const byFolder = new Map();
let total = 0;

for (const file of walk(SRC)) {
  const count = usesIn(readFileSync(file, 'utf8'));
  if (count === 0) continue;
  const folder = file.slice(SRC.length + 1).split(/[\\/]/)[0].replace(/\.(tsx?|css)$/, '');
  byFolder.set(folder, (byFolder.get(folder) || 0) + count);
  total += count;
}

const update = process.argv.includes('--update');
const hasBudget = existsSync(BUDGET_FILE);
const previous = hasBudget ? JSON.parse(readFileSync(BUDGET_FILE, 'utf8')).total : null;

console.log('Hard-coded colours outside src/theme:');
for (const [folder, count] of [...byFolder.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(count).padStart(6)}  ${folder}`);
}
console.log(`  ${String(total).padStart(6)}  TOTAL`);

if (update) {
  if (previous !== null && total > previous) {
    console.error(`\nRefused: the budget can only go down (was ${previous}, now ${total}).`);
    process.exit(1);
  }
  writeFileSync(
    BUDGET_FILE,
    JSON.stringify(
      { total, note: 'Only lower this number. Run: node scripts/check-colors.mjs --update', updatedAt: new Date().toISOString().slice(0, 10) },
      null,
      2
    ) + '\n'
  );
  console.log(`\nBudget recorded at ${total}.`);
  process.exit(0);
}

if (previous === null) {
  console.error('\nNo budget recorded yet. Run: node scripts/check-colors.mjs --update');
  process.exit(1);
}

if (total > previous) {
  console.error(`\nFAILED: ${total - previous} new hard-coded colour(s). Use the semantic classes (bg-surface, text-fg, border-line, bg-accent, text-success, text-danger, text-warning).`);
  process.exit(1);
}

console.log(`\nOK: ${total} of ${previous} allowed (${previous - total} converted so far).`);
