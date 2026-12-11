#!/usr/bin/env node
/**
 * check-dead-buttons.mjs (Phase P13 — Dead-button audit)
 * Scans src/components/**/*.tsx for:
 *   1. Empty no-op onClick={() => {}} handlers
 *   2. Explicit TODO/stub alert('coming soon') handlers
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.cwd(), 'src', 'components');
const NOOP_RE = /onClick=\{\s*\(\)\s*=>\s*\{\s*\}\s*\}/g;
const STUB_RE = /coming\s+soon|next\s+step/i;

const hits = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.tsx')) {
      const text = fs.readFileSync(full, 'utf8');
      const lines = text.split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (NOOP_RE.test(line)) {
          hits.push(`${path.relative(process.cwd(), full)}:${idx + 1} empty onClick={() => {}}`);
        }
        if (STUB_RE.test(line) && !line.trim().startsWith('//') && !line.trim().startsWith('*')) {
          hits.push(`${path.relative(process.cwd(), full)}:${idx + 1} stale placeholder text`);
        }
      });
    }
  }
}

walk(ROOT);
if (hits.length > 0) {
  console.warn(`check:dead-buttons found ${hits.length} item(s) to review:`);
  for (const h of hits.slice(0, 30)) console.warn('  -', h);
  process.exit(1);
}
console.log('check:dead-buttons OK - no empty onClick handlers or stale placeholders found.');
