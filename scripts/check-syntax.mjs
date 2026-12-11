#!/usr/bin/env node
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const TARGET_DIRS = ['src', 'electron', 'scan-engine/src', 'voice-engine/src', 'tests', 'scripts'];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'dist-electron') continue;
      walk(full, out);
    } else if (/\.(ts|tsx|mjs|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const problems = [];
for (const d of TARGET_DIRS) {
  for (const f of walk(join(ROOT, d))) {
    const rel = f.slice(ROOT.length + 1);
    const txt = readFileSync(f, 'utf8');
    const lines = txt.split(/\r?\n/);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.endsWith("('") || trimmed.endsWith('("') || trimmed.endsWith('(/')) {
        problems.push(`${rel}:${idx + 1}: unfinished literal/regex delimiter at end of line: ${trimmed}`);
      }
      if (/^\s*['"`][^'"`]*\t/.test(line) && !rel.endsWith('test.ts') && !rel.endsWith('test.tsx')) {
        problems.push(`${rel}:${idx + 1}: literal tab character inside string`);
      }
    });
  }
}

if (problems.length > 0) {
  console.error('Syntax check FAILED:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('OK: syntax check passed.');
