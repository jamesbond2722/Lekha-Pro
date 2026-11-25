#!/usr/bin/env node
/**
 * Runs the real readiness check for every organisation type.
 *
 * The check itself is TypeScript, so it is bundled with esbuild (already used
 * by the app build) and then imported. better-sqlite3 stays external because it
 * is a native module.
 *
 * Run: npm run readiness
 */

import { build } from 'esbuild';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outfile = path.join(root, 'dist-readiness', 'readiness.mjs');

fs.mkdirSync(path.dirname(outfile), { recursive: true });

await build({
  entryPoints: [path.join(root, 'scripts', 'readiness', 'readinessCheck.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  outfile,
  external: ['better-sqlite3'],
  logLevel: 'warning'
});

const { runReadiness } = await import(pathToFileURL(outfile).href);
const results = runReadiness(root);

for (const result of results) {
  console.log(
    `${result.status.padEnd(12)} ${result.key.padEnd(24)} ledgers=${String(result.ledgerCount).padStart(
      3
    )} groups=${String(result.groupCount).padStart(3)} bs=${result.balanceSheetBalanced ? 'ok ' : 'BAD'} ${
      result.notes.join(' ')
    }`
  );
}

const ready = results.filter((r) => r.status === 'ready').length;
const partly = results.filter((r) => r.status === 'partly_ready').length;
const soon = results.filter((r) => r.status === 'coming_soon').length;

console.log(`\n${ready} ready, ${partly} partly ready, ${soon} coming soon.`);
console.log('Wrote docs/ENTITY_READINESS.md and electron/templates/entity_registry.json');

if (ready + partly === 0) {
  console.error('No organisation type can be created. That is a failure, not a result.');
  process.exit(1);
}
