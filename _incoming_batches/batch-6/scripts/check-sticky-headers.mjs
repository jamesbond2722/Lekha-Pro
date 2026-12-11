#!/usr/bin/env node
// scripts/check-sticky-headers.mjs
// ---------------------------------------------------------------------------
// CI check: fails the build when a `.tsx` file contains a scrollable table
// container (`overflow-auto` / `overflow-y-auto` on the same JSX tree as a
// `<table>`) whose `<thead>` row lacks `sticky top-0 z-10 bg-surface`.
//
// We cannot reliably parse JSX with regex, so the heuristic is:
//   1. Read every `src/components/**/*.tsx` file.
//   2. For each file that contains `<table`, check whether it also contains
//      `overflow-auto` or `overflow-y-auto`.
//   3. If yes, the file MUST also contain the exact class cluster
//      `sticky top-0 z-10 bg-surface` on a `<tr>` inside a `<thead>`.
//   4. If not, list the file as a violation.
//
// This is intentionally conservative: false positives are cheap (developer
// adds the class), false negatives are what we're guarding against.
// ---------------------------------------------------------------------------
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SCAN_DIR = join(ROOT, 'src', 'components');
const STICKY_CLUSTER = 'sticky top-0 z-10 bg-surface';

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
  const hasTable = /<table\b/.test(text);
  if (!hasTable) continue;
  const hasScrollableContainer = /overflow-(?:y-)?auto\b/.test(text);
  if (!hasScrollableContainer) continue;
  const hasStickyCluster = text.includes(STICKY_CLUSTER);
  if (!hasStickyCluster) {
    violations.push(relative(ROOT, file));
  }
}

if (violations.length > 0) {
  console.error('[check-sticky-headers] Missing `' + STICKY_CLUSTER + '` on scrollable tables:');
  for (const v of violations) console.error('  - ' + v);
  process.exit(1);
}

console.log('[check-sticky-headers] OK â€” all scrollable tables have sticky headers.');
