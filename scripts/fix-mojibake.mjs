#!/usr/bin/env node
/**
 * fix-mojibake.mjs - repair double-encoded characters ("â€”" -> "—").
 *
 * Usage:
 *   node scripts/fix-mojibake.mjs <file> [<file> ...]            (dry run: only reports)
 *   node scripts/fix-mojibake.mjs --write <file> [<file> ...]    (applies the repair)
 *
 * Whole repo (PowerShell or any shell; the folder names are expanded by this script):
 *   node scripts/fix-mojibake.mjs --dir src --dir electron --dir scan-engine --dir voice-engine --dir docs
 *   node scripts/fix-mojibake.mjs --write --dir src --dir electron --dir scan-engine --dir voice-engine --dir docs
 *
 * Only the garbled pieces are changed. Line endings are kept. Files that are
 * changed are saved as UTF-8 without a BOM.
 */
import fs from 'node:fs';
import path from 'node:path';
import { repairMojibake, findMojibakeByLine, stripBom } from './mojibakeLib.mjs';

const EXTENSIONS = new Set(['.ts', '.tsx', '.md', '.json', '.js', '.mjs', '.cjs', '.css', '.html']);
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

function parseArgs(argv) {
  const opts = { write: false, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') opts.write = true;
    else if (a === '--dir') walk(argv[++i] ?? '', opts.files);
    else opts.files.push(a);
  }
  return opts;
}

function main() {
  const { write, files } = parseArgs(process.argv.slice(2));
  if (files.length === 0) {
    console.error('No files given. Example: node scripts/fix-mojibake.mjs --dir src --dir electron');
    process.exit(2);
  }
  let changedFiles = 0;
  let totalFixes = 0;
  let problems = 0;
  for (const file of files) {
    let raw;
    try {
      raw = fs.readFileSync(file);
    } catch (e) {
      console.error(`CANNOT READ ${file}: ${e.message}`);
      problems++;
      continue;
    }
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch {
      console.error(`SKIPPED ${file}: not valid UTF-8, please check it by hand.`);
      problems++;
      continue;
    }
    const hadBom = text.charCodeAt(0) === 0xfeff;
    const { text: fixed, changes } = repairMojibake(stripBom(text));
    if (changes.length === 0) continue;
    changedFiles++;
    totalFixes += changes.length;
    console.log(`${write ? 'FIXED ' : 'WOULD FIX '}${file}  (${changes.length} piece(s)${hadBom ? ', BOM removed' : ''})`);
    for (const l of findMojibakeByLine(stripBom(text)).slice(0, 5)) {
      console.log(`    line ${l.line}: ${l.found.join(' ')}`);
    }
    if (write) fs.writeFileSync(file, fixed, 'utf8');
  }
  console.log(
    `\n${write ? 'Repaired' : 'Dry run - found'} ${totalFixes} garbled piece(s) in ${changedFiles} of ${files.length} file(s).` +
      (write ? '' : ' Nothing was written. Add --write to apply.'),
  );
  if (problems > 0) process.exitCode = 1;
}

main();
