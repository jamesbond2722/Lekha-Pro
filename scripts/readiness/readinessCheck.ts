/**
 * Creates a real company for every organisation type and reports what happened.
 * Run with `npm run readiness`. It writes docs/ENTITY_READINESS.md and sets the
 * status of each type in electron/templates/entity_registry.json.
 *
 * This is deliberately a real creation, not a reading of the templates: the
 * only honest way to say "Ready" is to make the company and check it.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import Database from 'better-sqlite3';
import { seedCompanyDatabase } from '../../electron/db/queries/companySeeder';
import { generateBalanceSheetReport } from '../../electron/engine/reports';

export type ReadinessStatus = 'ready' | 'partly_ready' | 'coming_soon';

export interface EntityCheck {
  key: string;
  label: string;
  group: string | null;
  status: ReadinessStatus;
  /** How many industry packs name this type (0 means only Custom can be used). */
  industryCount: number;
  ledgerCount: number;
  groupCount: number;
  balanceSheetBalanced: boolean;
  unmappedAccounts: number;
  notes: string[];
}

interface Manifest {
  key: string;
  entity: string[];
}

function industryCountFor(templatesDir: string, entityKey: string): number {
  const dir = path.join(templatesDir, 'industries');
  if (!fs.existsSync(dir)) return 0;
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Manifest)
    .filter((m) => m.key !== 'custom' && Array.isArray(m.entity) && m.entity.includes(entityKey))
    .length;
}

function countUnmapped(db: Database.Database, formatCode: string): number {
  const groups = db
    .prepare(`
      SELECT COUNT(*) AS count FROM account_groups
      WHERE name != 'Suspense A/c'
        AND (fs_line_code IS NULL OR fs_line_code NOT IN (SELECT line_code FROM fs_lines WHERE format_code = ?))
    `)
    .get(formatCode) as { count: number };
  const ledgers = db
    .prepare(`
      SELECT COUNT(*) AS count FROM ledgers l
      JOIN account_groups g ON l.group_id = g.id
      WHERE COALESCE(l.fs_line_override, g.fs_line_code) IS NULL
         OR COALESCE(l.fs_line_override, g.fs_line_code) NOT IN (SELECT line_code FROM fs_lines WHERE format_code = ?)
    `)
    .get(formatCode) as { count: number };
  return (groups?.count || 0) + (ledgers?.count || 0);
}

export function checkEntity(
  templatesDir: string,
  migrationsDir: string,
  workDir: string,
  key: string,
  entry: any
): EntityCheck {
  const base: EntityCheck = {
    key,
    label: entry.label || key,
    group: entry.group || null,
    status: 'coming_soon',
    industryCount: 0,
    ledgerCount: 0,
    groupCount: 0,
    balanceSheetBalanced: false,
    unmappedAccounts: 0,
    notes: []
  };

  if (!entry.entityTemplate || !entry.primaryFormat) {
    base.notes.push('No chart-of-accounts template is configured yet.');
    return base;
  }

  // The check uses the seeder's own default pack, exactly as the wizard would
  // when the owner keeps the first choice.
  const industryCount = industryCountFor(templatesDir, key);
  base.industryCount = industryCount;
  if (industryCount === 0) {
    base.notes.push('No industry pack lists this type yet; only the Custom pack is offered.');
  }

  const filePath = path.join(workDir, `${key.toLowerCase()}_readiness.lekha`);
  try {
    seedCompanyDatabase({
      filePath,
      companyName: `${entry.label} Readiness Check`,
      state: 'Maharashtra',
      stateCode: '27',
      financialYearStart: '2025-04-01',
      financialYearEnd: '2026-03-31',
      booksBeginningFrom: '2025-04-01',
      entityType: key as any,
      businessType: 'TRADING',
      icaiLevel: 'LEVEL_IV',
      gstScheme: 'REGULAR',
      proprietorName: 'Test Owner',
      partners: [
        { name: 'Test Partner One', profitShareBp: 6000, agreedCapitalPaise: 60000000 },
        { name: 'Test Partner Two', profitShareBp: 4000, agreedCapitalPaise: 40000000 }
      ],
      templatesDir,
      migrationsDir,
      // A type marked coming soon must still be attempted, otherwise it could
      // never be promoted to Ready.
      allowUnprovenEntity: true
    });
  } catch (err: any) {
    const detail = String(err?.message || err)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' | ');
    base.notes.push(detail.slice(0, 400));
    return base;
  }

  const db = new Database(filePath, { readonly: true });
  try {
    const profile = db.prepare('SELECT statement_format FROM entity_profile').get() as
      | { statement_format: string }
      | undefined;
    const formatCode = profile?.statement_format || '';

    const systemGroups = (
      db.prepare('SELECT COUNT(*) AS count FROM account_groups WHERE is_system = 1').get() as {
        count: number;
      }
    ).count;
    base.groupCount = (
      db.prepare('SELECT COUNT(*) AS count FROM account_groups').get() as { count: number }
    ).count;
    base.ledgerCount = (
      db.prepare('SELECT COUNT(*) AS count FROM ledgers').get() as { count: number }
    ).count;
    base.unmappedAccounts = countUnmapped(db, formatCode);

    const sheet = generateBalanceSheetReport(db, { toDate: '2026-03-31' });
    base.balanceSheetBalanced = sheet.isBalanced;

    if (systemGroups !== 28) base.notes.push(`Expected 28 system groups, found ${systemGroups}.`);
    if (base.unmappedAccounts > 0) {
      base.notes.push(`${base.unmappedAccounts} account(s) do not reach a statement line.`);
    }
    if (!sheet.isBalanced) {
      base.notes.push(`Balance Sheet is out by ${sheet.differencePaise} paise.`);
    }

    const bracketNames = db
      .prepare("SELECT name FROM ledgers WHERE name LIKE '%(%' OR name LIKE '%[%'")
      .all() as Array<{ name: string }>;
    if (bracketNames.length > 0) {
      base.notes.push(`Ledger names contain brackets: ${bracketNames.map((l) => l.name).join(', ')}`);
    }

    const clean =
      systemGroups === 28 &&
      base.unmappedAccounts === 0 &&
      sheet.isBalanced &&
      bracketNames.length === 0;
    base.status = clean && industryCount > 0 ? 'ready' : 'partly_ready';
  } catch (err: any) {
    base.notes.push(`Check failed: ${err?.message || err}`);
  } finally {
    db.close();
  }

  return base;
}

export function runReadiness(root = process.cwd()): EntityCheck[] {
  const templatesDir = path.join(root, 'electron', 'templates');
  const migrationsDir = path.join(root, 'electron', 'migrations');
  const registryPath = path.join(templatesDir, 'entity_registry.json');
  const docsPath = path.join(root, 'docs', 'ENTITY_READINESS.md');

  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lekhapro-readiness-'));

  const checked: EntityCheck[] = [];
  try {
    for (const [key, entry] of Object.entries<any>(registry)) {
      if (!entry.group) continue;
      checked.push(checkEntity(templatesDir, migrationsDir, workDir, key, entry));
    }
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // A locked WAL file on Windows is harmless; it is in the temp folder.
    }
  }

  for (const result of checked) {
    if (registry[result.key]) registry[result.key].status = result.status;
  }
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');

  const lines: string[] = [
    '# Organisation types: what really works',
    '',
    'This file is generated by `npm run readiness`. It creates a real company for',
    'every organisation type, then checks that the chart of accounts is complete,',
    'every account reaches a statement line, and the empty Balance Sheet balances.',
    '',
    '**Do not edit by hand.** The status in this table is also written into',
    '`electron/templates/entity_registry.json`, which is what the Create Company',
    'wizard reads.',
    '',
    '| Organisation type | Group | Status | Industry packs | Ledgers | Groups | Balance Sheet | Notes |',
    '|---|---|---|---|---|---|---|---|'
  ];

  for (const result of checked) {
    const balance = result.balanceSheetBalanced ? 'Balances' : 'Does not balance';
    const notes = result.notes.length > 0 ? result.notes.join(' ') : '—';
    lines.push(
      `| ${result.label} | ${result.group} | ${result.status.replace('_', ' ')} | ${
        result.industryCount
      } | ${result.ledgerCount} | ${result.groupCount} | ${balance} | ${notes} |`
    );
  }

  fs.writeFileSync(docsPath, lines.join('\n') + '\n');

  return checked;
}
