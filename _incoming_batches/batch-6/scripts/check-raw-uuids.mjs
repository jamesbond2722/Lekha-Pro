#!/usr/bin/env node
// scripts/check-raw-uuids.mjs
// ---------------------------------------------------------------------------
// CI check: fails the build when a `.tsx` file interpolates a raw UUID-ish
// entity id into user-facing text.
//
// The rule: a template literal or JSX expression that contains one of the
// known id prefixes (`vch_`, `led_`, `ve_`, `grp_`, `stk_`, `god_`, `unit_`,
// `plug_`, `run_`, `prm_`) inside a string that appears to be user-facing
// (i.e. not inside a `title=`, `aria-label=`, `data-*`, or code comment) is
// a violation.
//
// The check is deliberately narrow so it doesn't flag legitimate uses like
// `key={row.id}` (React keys are not user-facing) or `data-id={row.id}`
// (data attributes are not visible).
// ---------------------------------------------------------------------------
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SCAN_DIR = join(ROOT, 'src', 'components');
const UUID_PREFIXES = [
  'vch_', 'led_', 've_', 'grp_', 'stk_', 'god_', 'unit_', 'plug_', 'run_', 'prm_',
];

function walk(dir) {
  const results = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) results.push(...walk(full));
    else if (name.endsWith('.tsx')) results.push(full);
  }
  return results;
}

const violations = [];

for (const file of walk(SCAN_DIR)) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip obvious non-user-facing contexts.
    if (/\bkey=\{/.test(line)) continue;
    if (/\btitle=\{/.test(line)) continue;
    if (/\baria-label=\{/.test(line)) continue;
    if (/\bdata-[a-z-]+\{/.test(line)) continue;
    if (/^\s*\/\//.test(line)) continue;
    if (/^\s*\*/.test(line)) continue;
    // Flag if a user-facing template literal contains an id prefix.
    for (const prefix of UUID_PREFIXES) {
      const re = new RegExp(`\\$\\{[^}]*\\b${prefix}`, 'g');
      if (re.test(line)) {
        // Skip when the enclosing JSX expression looks like an id prop only.
        if (/<(?:select|option)[^>]*\bvalue=\{/.test(line)) continue;
        violations.push(`${relative(ROOT, file)}:${i + 1}  ${line.trim()}`);
        break;
      }
    }
  }
}

if (violations.length > 0) {
  console.error('[check-raw-uuids] Raw entity ids interpolated into user-facing strings:');
  for (const v of violations) console.error('  ' + v);
  console.error('\nFix by resolving the id to a human name via the appropriate lookup map');
  console.error('(e.g. ledgersById, stockItemsById) before displaying it.');
  process.exit(1);
}

console.log('[check-raw-uuids] OK â€” no raw entity ids in user-facing strings.');
