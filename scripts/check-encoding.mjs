#!/usr/bin/env node
/**
 * check-encoding.mjs - fails if any .ts/.tsx/.md/.json under src, electron,
 * scan-engine or voice-engine still contains double-encoded characters such as
 * "â€”", "Â·" or "â†’".  Run with: npm run check:encoding
 * To repair: node scripts/fix-mojibake.mjs --write --dir src --dir electron ...
 */
import fs from 'node:fs';
import path from 'node:path';
import { findMojibakeByLine, stripBom } from './mojibakeLib.mjs';

const ROOTS = ['src', 'electron', 'scan-engine', 'voice-engine'];
const EXTENSIONS = new Set(['.ts', '.tsx', '.md', '.json']);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-electron', 'release', '.git', 'coverage']);

function walk(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), out);
    } else if (EXTENSIONS.has(path.extname(entry.name))) {
      out.push(path.join(dir, entry.name));
    }
  }
}

const files = [];
for (const root of ROOTS) walk(root, files);


const JSX_UNICODE_RE = /\\u[0-9a-fA-F]{4}/;
function findLiteralJsxUnicode(file, text) {
  if (!file.endsWith('.tsx')) return [];
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '');
    if (JSX_UNICODE_RE.test(stripped)) {
      out.push({ line: i + 1, found: stripped.match(/\\u[0-9a-fA-F]{4}/g) || [] });
    }
  }
  return out;
}

let bad = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const clean = stripBom(text);
  const hits = [...findMojibakeByLine(clean), ...findLiteralJsxUnicode(file, clean)];
  if (hits.length === 0) continue;
  bad++;
  console.error(`GARBLED TEXT in ${file}`);
  for (const h of hits.slice(0, 5)) console.error(`    line ${h.line}: ${h.found.join(' ')}`);
}

if (bad > 0) {
  console.error(`\ncheck:encoding FAILED - ${bad} file(s) have garbled characters.`);
  console.error('Fix: node scripts/fix-mojibake.mjs --write --dir src --dir electron --dir scan-engine --dir voice-engine');
  process.exit(1);
}
console.log(`check:encoding OK - ${files.length} file(s) checked, no garbled characters.`);
