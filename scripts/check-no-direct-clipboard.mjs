#!/usr/bin/env node
/**
 * check-no-direct-clipboard.mjs (Phase P1 / Rule R1)
 * Fails if any file under src/ (other than src/utils/copyText.ts) calls navigator.clipboard directly.
 */
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED = new Set([path.normalize('src/utils/copyText.ts')]);
const hits = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name)) {
      if (ALLOWED.has(path.normalize(full))) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (/navigator\.clipboard\b/.test(text)) hits.push(full);
    }
  }
}

walk('src');
if (hits.length > 0) {
  console.error('Direct navigator.clipboard usage found (use src/utils/copyText.ts instead):');
  for (const h of hits) console.error('  -', h);
  process.exit(1);
}
console.log('check:no-direct-clipboard OK - all clipboard writes use src/utils/copyText.ts.');
