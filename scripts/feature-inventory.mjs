#!/usr/bin/env node
/**
 * Feature inventory / truth table generator (KILO_MASTER_PROMPT task A5).
 *
 * For every screen in src/config/releaseScope.ts it reports:
 *   - the component file
 *   - whether the screen talks to the backend
 *   - whether it contains hard-coded sample data
 *   - which backend operations it calls
 * and it lists backend operations that no screen calls.
 *
 * It only reads files. It never changes app code.
 *
 * Run: npm run inventory
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

// ---------- 1. release scope ----------
const scopeSrc = read('src/config/releaseScope.ts');
const scopeEntries = [];
const entryRe =
  /\{\s*view:\s*'([^']+)',\s*title:\s*'([^']*)',\s*release:\s*'([^']+)',\s*enabled:\s*(true|false),\s*reason:\s*'([^']*)'\s*\}/g;
let m;
while ((m = entryRe.exec(scopeSrc))) {
  scopeEntries.push({
    view: m[1],
    title: m[2].replace(/\\'/g, "'"),
    release: m[3],
    enabled: m[4] === 'true',
    reason: m[5]
  });
}

// ---------- 2. map view -> component file ----------
const layoutSrc = read('src/components/layout/GatewayLayout.tsx');
const viewToComponent = new Map();
// Each `case 'view':` block renders one component; take the first JSX component
// in the block (some views are conditional, e.g. dashboard in visual mode).
for (const block of layoutSrc.split(/\n\s*case '/).slice(1)) {
  const view = block.slice(0, block.indexOf("'"));
  const comp = /<([A-Za-z0-9_]+)\s*\/>/.exec(block);
  if (view && comp) viewToComponent.set(view, comp[1]);
}

const componentFiles = walk('src/components').filter(
  (f) => f.endsWith('.tsx') && !f.endsWith('.test.tsx')
);
const componentFileByName = new Map();
for (const file of componentFiles) {
  const src = read(file);
  const decl = /export (?:const|function) ([A-Za-z0-9_]+)/g;
  let d;
  while ((d = decl.exec(src))) componentFileByName.set(d[1], file);
}

// ---------- 3. backend operations registry ----------
const operationSources = [
  'electron/db/queries/index.ts',
  'electron/db/queries/domainQueryRouter.ts',
  'electron/db/queries/bankingDomainRouter.ts',
  'electron/db/queries/taxDomainRouter.ts',
  'electron/db/queries/gstDomainRouter.ts',
  'electron/db/queries/inventoryDomainRouter.ts',
  'electron/db/queries/backupDomainRouter.ts',
  'electron/db/queries/institutionDomainRouter.ts',
  'electron/db/reportHandlers.ts'
].filter(exists);

const registeredOps = new Set();
for (const file of operationSources) {
  const src = read(file);
  for (const mm of src.matchAll(/\bcase\s+'([^']+)'/g)) registeredOps.add(mm[1]);
  for (const mm of src.matchAll(/ipcMain\.handle\(\s*'([^']+)'/g)) registeredOps.add(mm[1]);
}
// named queries dispatched through `query: 'name'` maps in domain routers
for (const file of operationSources) {
  const src = read(file);
  for (const mm of src.matchAll(/^\s{2,4}'([a-zA-Z]+:[a-zA-Z0-9]+)':/gm)) registeredOps.add(mm[1]);
}

// ---------- 4. per-screen analysis ----------
const FABRICATION_PATTERNS = [
  { re: /\bSAMPLE_[A-Z0-9_]+/, label: 'SAMPLE_ constant' },
  { re: /\bINITIAL_(?:CLASSES|STUDENTS|DUE_DATES|BATCHES|VOUCHERS|LEDGERS)\b/, label: 'INITIAL_ fixture' },
  { re: /\bMOCK_[A-Z0-9_]+/, label: 'MOCK_ constant' },
  { re: /Math\.max\(\s*\d{6,}\s*,/, label: 'Math.max floor on real figures' },
  { re: /ackNumber:\s*'[A-Z0-9]{6,}'/, label: 'invented acknowledgement number' },
  { re: /'ARN\d{6,}'/, label: 'invented ARN' },
  { re: /(?:id|partyName|name):\s*'[^']*(?:Apex|Demo|Sample)[^']*'/, label: 'demo name' },
  { re: /\bif\s*\(\s*list\.length\s*===\s*0\s*\)\s*\{\s*list\.push\(/, label: 'fake fallback row when empty' },
  {
    re: /from '[^']*services\/(accounting|financialReports|balanceSheet|statutoryReports)'/,
    label: 'screen-side accounting calculator (duplicates the engine)'
  },
  {
    re: /(?:outCgst|outSgst|outIgst|inCgst|inSgst|inIgst|b2csTax)\s*\+=/,
    label: 'GST totals computed in the screen instead of the engine'
  }
];

function analyseFile(file) {
  const src = read(file);
  const ops = new Set();
  for (const mm of src.matchAll(/(?:\.query|\.invoke)\(\s*'([a-z][a-zA-Z]*:[a-zA-Z0-9]+)'/g)) {
    ops.add(mm[1]);
  }
  for (const mm of src.matchAll(/query\(\s*'([a-z][a-zA-Z]*:[a-zA-Z0-9]+)'/g)) {
    ops.add(mm[1]);
  }

  const serviceImports = [...src.matchAll(/from '([^']*services\/[^']+)'/g)].map((x) => x[1]);
  for (const imp of serviceImports) {
    const rel = path.posix.normalize(path.posix.join(path.posix.dirname(file), imp));
    const candidates = [`${rel}.ts`, `${rel}.tsx`];
    for (const cand of candidates) {
      if (!exists(cand)) continue;
      const svc = read(cand);
      for (const mm of svc.matchAll(/query\(\s*'([a-z][a-zA-Z]*:[a-zA-Z0-9]+)'/g)) {
        ops.add(mm[1]);
      }
      for (const mm of svc.matchAll(/'(db:[a-zA-Z]+)'/g)) ops.add(mm[1]);
    }
  }

  const usesBridge =
    ops.size > 0 ||
    serviceImports.length > 0 ||
    /lekhaDb|getDbBridge|requireDbBridge/.test(src) ||
    serviceImports.some((s) => /services\/(reportService|featureService|editLogService|lockDateService|financialYearService|seriesService|searchService|voucherExtrasService|gstService|taxService|bankingService|backupService)/.test(s)) ||
    /useApp\(\)/.test(src);

  const fabricated = FABRICATION_PATTERNS.filter((p) => p.re.test(src)).map((p) => p.label);

  return { file, ops, usesBridge, fabricated, lineCount: src.split('\n').length };
}

const screens = scopeEntries.map((entry) => {
  const componentName = viewToComponent.get(entry.view);
  const file = componentName ? componentFileByName.get(componentName) : undefined;
  if (!file) {
    return { ...entry, componentName, file: null, ops: new Set(), usesBridge: false, fabricated: [], lineCount: 0, status: entry.enabled ? 'Missing' : 'Not in release' };
  }
  const info = analyseFile(file);
  let status;
  if (!entry.enabled) status = 'Not in release';
  else if (!info.usesBridge) status = 'Mock';
  else if (info.fabricated.length > 0) status = 'Partial';
  else status = 'Real';
  return { ...entry, componentName, ...info, status };
});

// ---------- 5. used operations ----------
const allSrc = walk('src').filter((f) => /\.(ts|tsx)$/.test(f));
const usedOps = new Set();
for (const file of allSrc) {
  const src = read(file);
  for (const mm of src.matchAll(/'([a-z][a-zA-Z]*:[a-zA-Z0-9]+)'/g)) {
    if (registeredOps.has(mm[1])) usedOps.add(mm[1]);
  }
  for (const mm of src.matchAll(/'(db:[a-zA-Z]+)'/g)) {
    if (registeredOps.has(mm[1])) usedOps.add(mm[1]);
  }
}

const sortedOps = [...registeredOps].sort();
const unusedOps = sortedOps.filter((op) => !usedOps.has(op));

// ---------- 6. write the document ----------
const statusOrder = { Real: 0, Partial: 1, Mock: 2, Missing: 3, 'Not in release': 4 };
screens.sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9) || a.view.localeCompare(b.view));

const now = new Date().toISOString().slice(0, 10);
const counts = screens.reduce((acc, s) => ((acc[s.status] = (acc[s.status] || 0) + 1), acc), {});

const lines = [];
lines.push('# LekhaPro feature truth table');
lines.push('');
lines.push(`Generated by \`npm run inventory\` (scripts/feature-inventory.mjs) on ${now}.`);
lines.push('');
lines.push('Status meaning:');
lines.push('');
lines.push('| Status | Meaning |');
lines.push('|---|---|');
lines.push('| **Real** | Talks to the engine/database and shows no invented data. |');
lines.push('| **Partial** | Talks to the backend but still contains some hard-coded values. |');
lines.push('| **Mock** | Screen exists but does not call the backend (or calls the wrong bridge). |');
lines.push('| **Missing** | In the release scope but no component could be found. |');
lines.push('| **Not in release** | Hidden behind `src/config/releaseScope.ts`; returns in a later release. |');
lines.push('');
lines.push('Counts: ' + Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' | '));
lines.push('');
lines.push('## Screens');
lines.push('');
lines.push('| Screen | Release | Status | Backend | Fabricated values found | Component | Lines | Ops used |');
lines.push('|---|---|---|---|---|---|---|---|');
for (const s of screens) {
  const ops = [...s.ops].sort();
  const shownOps = ops.length > 8 ? `${ops.slice(0, 8).join(', ')} ... (+${ops.length - 8})` : ops.join(', ');
  lines.push(
    `| ${s.title} (\`${s.view}\`) | ${s.release} | **${s.status}** | ${s.usesBridge ? 'yes' : 'no'} | ${
      s.fabricated.length ? s.fabricated.join('; ') : '-'
    } | ${s.file ? `\`${s.file}\`` : '-'} | ${s.lineCount || '-'} | ${shownOps || '-'} |`
  );
}
lines.push('');
lines.push('## Backend operations no screen calls');
lines.push('');
lines.push(`Registered operations: ${sortedOps.length}. Called by at least one screen/service: ${usedOps.size}. Never called: ${unusedOps.length}.`);
lines.push('');
if (unusedOps.length === 0) {
  lines.push('None.');
} else {
  lines.push('| Operation | Where it is registered |');
  lines.push('|---|---|');
  for (const op of unusedOps) {
    const where = operationSources.filter((f) => read(f).includes(`'${op}'`));
    lines.push(`| \`${op}\` | ${where.map((w) => `\`${w}\``).join('<br>')} |`);
  }
}
lines.push('');
lines.push('## How to read this table');
lines.push('');
lines.push('- A screen marked **Not in release** is unreachable from menus, Go-To and shortcuts (see `src/config/releaseScope.ts`) and `GatewayLayout` refuses to render it.');
lines.push('- The table is generated from source text, so it is a map of what the code contains, not a substitute for a test. Runtime behaviour is proven by `npm test` and `npm run test:e2e`.');
lines.push('');

fs.writeFileSync(path.join(root, 'docs/FEATURE_TRUTH_TABLE.md'), lines.join('\n'), 'utf8');

console.log(`Wrote docs/FEATURE_TRUTH_TABLE.md`);
console.log(`Screens: ${screens.length} | ` + Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(', '));
console.log(`Backend operations: ${sortedOps.length} registered, ${usedOps.size} used, ${unusedOps.length} never called.`);
