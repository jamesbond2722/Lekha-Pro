#!/usr/bin/env node
/**
 * Codemod to convert hard-coded palette classes and hex colours in src/ to
 * semantic theme tokens (bg-app, bg-surface, text-fg, text-fg-muted, border-line,
 * accent, success, danger, warning).
 *
 * Usage:
 *   node scripts/codemod-colors.mjs <folder-or-file> [--dry]
 *   node scripts/codemod-colors.mjs src/components --dry
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const target = process.argv[2] || 'src/components';
const dry = process.argv.includes('--dry');

const SKIP_DIRS = new Set(['theme', 'print']);

function walk(p, out = []) {
  const st = statSync(p);
  if (st.isFile()) {
    if (/\.(tsx?|css)$/.test(p)) out.push(p);
    return out;
  }
  for (const entry of readdirSync(p, { withFileTypes: true })) {
    const full = join(p, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, out);
    } else if (/\.(tsx?|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const RULES = [
  // Hex backgrounds -> app / surface / accent
  [/\bbg-\[#0[0-9a-fA-F]{5}\]/g, 'bg-app'],
  [/\bbg-\[#1[0-9a-fA-F]{5}\]/g, 'bg-surface'],
  [/\bbg-\[#2[0-9a-fA-F]{5}\]/g, 'bg-surface'],
  [/\bbg-\[#[Ff]7[Bb]500\]/g, 'bg-accent'],
  [/\bbg-\[#[0-9a-fA-F]{3,8}\]/g, 'bg-surface'],

  // Hex text & borders
  [/\btext-\[#[Ff]7[Bb]500\]/g, 'text-accent'],
  [/\btext-\[#[0-9a-fA-F]{3,8}\]/g, 'text-fg'],
  [/\bborder-\[#[Ff]7[Bb]500\]/g, 'border-accent'],
  [/\bborder-\[#[0-9a-fA-F]{3,8}\]/g, 'border-line'],
  [/\bdivide-\[#[0-9a-fA-F]{3,8}\]/g, 'divide-line'],
  [/\bring-\[#[0-9a-fA-F]{3,8}\]/g, 'ring-accent'],

  // Slate / gray / zinc / neutral / stone backgrounds
  [/\bbg-(?:slate|gray|zinc|neutral|stone)-(?:900|950)(?:\/\d+)?\b/g, 'bg-app'],
  [/\bbg-(?:slate|gray|zinc|neutral|stone)-(?:700|800)(?:\/\d+)?\b/g, 'bg-surface'],
  [/\bbg-(?:slate|gray|zinc|neutral|stone)-(?:50|100|200|300|400|500|600)(?:\/\d+)?\b/g, 'bg-app'],

  // Slate / gray text
  [/\btext-(?:slate|gray|zinc|neutral|stone)-(?:50|100|200|800|900|950)\b/g, 'text-fg'],
  [/\btext-(?:slate|gray|zinc|neutral|stone)-(?:300|400|500|600|700)\b/g, 'text-fg-muted'],
  [/\bplaceholder-(?:slate|gray|zinc|neutral|stone)-\d+\b/g, 'placeholder-fg-muted'],

  // Slate / gray borders & dividers
  [/\bborder-(?:slate|gray|zinc|neutral|stone)-\d+(?:\/\d+)?\b/g, 'border-line'],
  [/\bdivide-(?:slate|gray|zinc|neutral|stone)-\d+(?:\/\d+)?\b/g, 'divide-line'],
  [/\bring-(?:slate|gray|zinc|neutral|stone)-\d+(?:\/\d+)?\b/g, 'ring-line'],

  // Accent (amber / yellow / indigo / blue / sky / purple / violet)
  [/\bbg-(?:amber|yellow)-(?:400|500|600)\b/g, 'bg-accent'],
  [/\bbg-(?:amber|yellow|blue|indigo|sky|purple|violet|cyan|teal)-(?:50|100|900|950)(?:\/\d+)?\b/g, 'bg-app'],
  [/\bbg-(?:blue|indigo|sky|purple|violet|cyan|teal)-(?:500|600|700|800)(?:\/\d+)?\b/g, 'bg-accent'],
  [/\btext-(?:amber|yellow|blue|indigo|sky|purple|violet|cyan)-(?:200|300|400|500|600|700)\b/g, 'text-accent'],
  [/\bborder-(?:amber|yellow|blue|indigo|sky|purple|violet|cyan)-\d+(?:\/\d+)?\b/g, 'border-accent'],
  [/\bring-(?:amber|yellow|blue|indigo|sky|purple|violet|cyan)-\d+(?:\/\d+)?\b/g, 'ring-accent'],

  // Success (emerald / green / teal / lime)
  [/\bbg-(?:emerald|green|lime)-(?:50|100|900|950)(?:\/\d+)?\b/g, 'bg-app'],
  [/\bbg-(?:emerald|green|teal|lime)-(?:500|600|700|800)(?:\/\d+)?\b/g, 'bg-success'],
  [/\btext-(?:emerald|green|teal|lime)-\d+\b/g, 'text-success'],
  [/\bborder-(?:emerald|green|teal|lime)-\d+(?:\/\d+)?\b/g, 'border-success'],
  [/\bring-(?:emerald|green|teal|lime)-\d+(?:\/\d+)?\b/g, 'ring-success'],

  // Danger (rose / red)
  [/\bbg-(?:rose|red)-(?:50|100|900|950)(?:\/\d+)?\b/g, 'bg-app'],
  [/\bbg-(?:rose|red)-(?:500|600|700|800)(?:\/\d+)?\b/g, 'bg-danger'],
  [/\btext-(?:rose|red)-\d+\b/g, 'text-danger'],
  [/\bborder-(?:rose|red)-\d+(?:\/\d+)?\b/g, 'border-danger'],
  [/\bring-(?:rose|red)-\d+(?:\/\d+)?\b/g, 'ring-danger'],

  // Warning (orange / fuchsia / pink)
  [/\bbg-(?:orange|fuchsia|pink)-(?:50|100|900|950)(?:\/\d+)?\b/g, 'bg-app'],
  [/\bbg-(?:orange|fuchsia|pink)-(?:500|600|700|800)(?:\/\d+)?\b/g, 'bg-warning'],
  [/\btext-(?:orange|fuchsia|pink)-\d+\b/g, 'text-warning'],
  [/\bborder-(?:orange|fuchsia|pink)-\d+(?:\/\d+)?\b/g, 'border-warning'],

  // Gradient stops left behind
  [/\b(?:from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+(?:\/\d+)?\b/g, ''],
  [/\b(?:from|via|to)-\[#[0-9a-fA-F]{3,8}\]/g, '']
];

let filesChanged = 0;
let replacements = 0;

for (const file of walk(target)) {
  const original = readFileSync(file, 'utf8');
  let next = original;
  for (const [re, rep] of RULES) {
    next = next.replace(re, () => {
      replacements++;
      return rep;
    });
  }
  // Fix accidental text-accent-fg-muted -> text-fg-muted and hover:text-white -> hover:text-fg
  next = next.replace(/\btext-accent-fg-muted\b/g, 'text-fg-muted');
  next = next.replace(/\bhover:text-white\b/g, 'hover:text-fg');
  // Normalize text-white in strings/template literals: on bg-accent -> text-accent-fg; on neutral surfaces -> text-fg
  next = next.replace(/(["'`])([^"'`\n]*\btext-white\b[^"'`\n]*)\1/g, (full, q, cls) => {
    if (/\b(?:bg-success|bg-danger|bg-warning|bg-black)\b/.test(cls)) return full;
    if (/\bbg-accent\b/.test(cls)) return `${q}${cls.replace(/\btext-white\b/g, 'text-accent-fg')}${q}`;
    return `${q}${cls.replace(/\btext-white\b/g, 'text-fg')}${q}`;
  });
  // Normalize text-fg on bg-accent (must match word boundary, not text-fg-muted)
  next = next.replace(/\bbg-accent\b([^"\n]*?)\btext-fg\b(?!-)/g, 'bg-accent$1text-accent-fg');

  if (next !== original) {
    filesChanged++;
    if (!dry) writeFileSync(file, next, 'utf8');
  }
}

console.log(`${dry ? '[DRY] ' : ''}Files changed: ${filesChanged}, replacements: ${replacements}`);
