/**
 * cleanup-temp-folders.mjs
 * ---------------------------------------------------------------------------
 * Phase 1A Housekeeping (F8.4 / RC-22):
 *   1. Removes leftover temporary test directories (`temp_test_e3_e4`,
 *      `temp_test_readiness`, `test-results`) from the repository root.
 *   2. Verifies `package.json` `build.files` excludes all temporary folders
 *      so nothing ever leaks into the Windows NSIS installer.
 * ---------------------------------------------------------------------------
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = process.cwd();
const LEFTOVER_DIRS = ['temp_test_e3_e4', 'temp_test_readiness', 'test-results'];

let removedCount = 0;
for (const dirName of LEFTOVER_DIRS) {
  const fullPath = path.join(ROOT, dirName);
  if (fs.existsSync(fullPath)) {
    fs.rmSync(fullPath, { recursive: true, force: true });
    removedCount += 1;
    console.log(`[cleanup] Removed leftover directory: ${dirName}`);
  }
}

const pkgPath = path.join(ROOT, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const buildFiles = Array.isArray(pkg?.build?.files) ? pkg.build.files : [];
  const leaked = buildFiles.filter((entry) =>
    LEFTOVER_DIRS.some((dir) => String(entry).includes(dir)),
  );
  if (leaked.length > 0) {
    console.error(`[cleanup] ERROR: package.json build.files references temp folders: ${leaked.join(', ')}`);
    process.exit(1);
  }
}

console.log(`[cleanup] Done. Removed ${removedCount} leftover folder(s); installer file list verified clean.`);
