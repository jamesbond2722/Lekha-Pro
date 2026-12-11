#!/usr/bin/env node
/**
 * Enforces a single fictional demo identity (`src/shared/sampleIdentity.ts`).
 * Fails if blocklisted real-looking names or non-approved GSTIN strings appear
 * outside `tests/fixtures/phoneticNames.ts` and `src/shared/sampleIdentity.ts`.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, normalize } from 'node:path';

const ROOT = process.cwd();
const TARGET_DIRS = ['src', 'electron', 'scan-engine/src', 'voice-engine/src', 'tests'];
const EXCLUDED_SUFFIXES = [
  normalize('src/shared/sampleIdentity.ts'),
  normalize('tests/fixtures/phoneticNames.ts'),
  normalize('scripts/check-samples.mjs'),
];

const BLOCKED_NAMES_RE = /\b(Ramesh|Suresh|Shohib|Sharma|Kumar|Gupta)\b/i;
const GSTIN_RE = /\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][A-Z0-9]Z[A-Z0-9]\b/g;
const ALLOWED_GSTINS = new Set(['29ABCDE1234F1ZW', '27ABCDE1234F1Z0', '29ABCDE1234F1Z5']);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(full, out);
    } else if (/\.(ts|tsx|js|cjs|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const relDir of TARGET_DIRS) {
  for (const file of walk(join(ROOT, relDir))) {
    const rel = normalize(file.slice(ROOT.length + 1));
    if (EXCLUDED_SUFFIXES.some((ex) => rel.endsWith(ex))) continue;
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const nameHit = line.match(BLOCKED_NAMES_RE);
      if (nameHit) {
        violations.push(`${rel}:${idx + 1}: blocklisted demo name "${nameHit[0]}" (use src/shared/sampleIdentity.ts)`);
      }
      const gstins = line.match(GSTIN_RE) || [];
      for (const g of gstins) {
        if (!ALLOWED_GSTINS.has(g)) {
          violations.push(`${rel}:${idx + 1}: non-standard GSTIN "${g}" (use 29ABCDE1234F1ZW or 27ABCDE1234F1Z0)`);
        }
      }
    });
  }
}

if (violations.length > 0) {
  console.error(`FAIL: Found ${violations.length} sample-identity violation(s):\n` + violations.join('\n'));
  process.exit(1);
}

console.log('OK: sample identity check passed.');
