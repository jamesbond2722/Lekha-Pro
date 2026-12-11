#!/usr/bin/env node
/**
 * Wording standard check (Design D11).
 * Fails if banned jargon ("Windows App", "Workspace", "Dashboard", "Visual Mode",
 * "Tally Classic") is used in visible UI labels inside active v1.0 screens.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const TARGETS = [
  join(ROOT, 'src', 'labels.ts'),
  join(ROOT, 'src', 'components', 'layout'),
  join(ROOT, 'src', 'components', 'dashboard'),
  join(ROOT, 'src', 'components', 'onboarding'),
  join(ROOT, 'src', 'components', 'vouchers')
];

const BANNED_VISIBLE_PHRASES = [
  />\s*WINDOWS APP\s*</i,
  />\s*LEKHAPRO WORKSPACE\s*</i,
  />\s*Visual Mode\s*</i,
  />\s*Tally Classic\s*</i,
  /['"`]Dashboard['"`]/
];

function walk(p, out = []) {
  if (!existsSync(p)) return out;
  if (p.endsWith('.ts') || p.endsWith('.tsx')) {
    out.push(p);
    return out;
  }
  for (const entry of readdirSync(p, { withFileTypes: true })) {
    const full = join(p, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const violations = [];
for (const target of TARGETS) {
  for (const file of walk(target)) {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (/^(?:\*|\/\/|\/\*)/.test(trimmed)) return;
      for (const re of BANNED_VISIBLE_PHRASES) {
        if (re.test(line)) {
          violations.push(`${file.slice(ROOT.length + 1)}:${idx + 1}: ${trimmed}`);
        }
      }
    });
  }
}

if (violations.length > 0) {
  console.error('Wording check FAILED:\n' + violations.join('\n'));
  process.exit(1);
}

console.log('OK: wording check passed across labels, layout, dashboard, onboarding, and vouchers.');
