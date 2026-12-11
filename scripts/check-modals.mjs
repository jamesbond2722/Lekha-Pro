import fs from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const ALLOWED_FILE = path.normalize('src/components/common/ModalShell.tsx');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const file of walk(SRC_ROOT)) {
  const rel = path.normalize(path.relative(process.cwd(), file));
  if (rel === ALLOWED_FILE) continue;
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('fixed inset-0')) {
    violations.push(rel);
  }
}

if (violations.length > 0) {
  console.error(`FAIL: Found ${violations.length} file(s) using "fixed inset-0" outside ModalShell.tsx:`);
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log('OK: modal check passed — 0 overlays using "fixed inset-0" outside ModalShell.tsx.');
