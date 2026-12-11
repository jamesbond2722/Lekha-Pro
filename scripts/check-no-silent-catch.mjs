#!/usr/bin/env node
/**
 * Fails if any source file under src/, electron/, scan-engine/, or voice-engine/
 * contains an empty catch {} or .catch(() => {}) block without an explicit
 * `// allow-silent: <reason>` comment on the same or preceding line.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const TARGET_DIRS = ['src', 'electron', 'scan-engine/src', 'voice-engine/src'];
const SILENT_CATCH_RE = /(?:catch\s*(?:\([^)]*\))?\s*\{\s*\}|\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\))/;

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
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!SILENT_CATCH_RE.test(line)) continue;
      const prevLine = i > 0 ? lines[i - 1] : '';
      if (/\/\/\s*allow-silent:/i.test(line) || /\/\/\s*allow-silent:/i.test(prevLine)) continue;
      violations.push(`${file.slice(ROOT.length + 1)}:${i + 1}: ${line.trim()}`);
    }
  }
}

if (violations.length > 0) {
  console.error(`FAIL: Found ${violations.length} silent catch block(s):\n` + violations.join('\n'));
  process.exit(1);
}

console.log('OK: no silent catch blocks found.');
