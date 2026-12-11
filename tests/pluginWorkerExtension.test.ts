import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import Database from 'better-sqlite3';
import { WORKER_FILENAME, probePluginHealth, runPlugin } from '../electron/engine/plugin/pluginRunner';
import type { PluginManifest } from '../src/shared/pluginTypes';

describe('Phase 1A: Plugin Worker .cjs Extension & Health Probe (PG1 / RC-4)', () => {
  it('uses .cjs extension in pluginRunner and build-electron.mjs to avoid ES module require errors', () => {
    expect(WORKER_FILENAME).toBe('pluginRunnerWorker.cjs');
    const buildScript = fs.readFileSync(path.resolve('scripts/build-electron.mjs'), 'utf8');
    expect(buildScript).toContain("outfile: path.join(outDir, 'pluginRunnerWorker.cjs')");
    expect(buildScript).not.toContain('pluginRunnerWorker.js');
  });

  it('validates read-only SQL plugins cleanly via probePluginHealth without exposing stack traces', () => {
    const tmpDir = fs.mkdtempSync(path.join(process.cwd(), '.tmp-plugin-test-'));
    const dbPath = path.join(tmpDir, 'probe.lekha');
    try {
      const db = new Database(dbPath);
      db.exec('CREATE TABLE ledgers (id TEXT PRIMARY KEY, name TEXT); INSERT INTO ledgers VALUES ('l1', 'Cash');');
      db.close();

      const validManifest: PluginManifest = {
        id: 'gst-rate-summary',
        name: 'GST Rate-wise Sales Summary',
        version: '1.0.0',
        capability: 'custom_report',
        payload: { sql: 'SELECT id, name FROM ledgers' },
      } as unknown as PluginManifest;

      const health = probePluginHealth(dbPath, validManifest);
      expect(health.ok).toBe(true);

      const brokenManifest: PluginManifest = {
        id: 'broken-table-plugin',
        name: 'Broken Table Plugin',
        version: '1.0.0',
        capability: 'custom_report',
        payload: { sql: 'SELECT * FROM nonexistent_table_xyz' },
      } as unknown as PluginManifest;

      const brokenHealth = probePluginHealth(dbPath, brokenManifest);
      expect(brokenHealth.ok).toBe(false);
      expect(brokenHealth.message).toContain('not present in this company file');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('executes a read-only plugin query cleanly and returns rows', async () => {
    const tmpDir = fs.mkdtempSync(path.join(process.cwd(), '.tmp-plugin-run-'));
    const dbPath = path.join(tmpDir, 'run.lekha');
    try {
      const db = new Database(dbPath);
      db.exec('CREATE TABLE ledgers (id TEXT PRIMARY KEY, name TEXT); INSERT INTO ledgers VALUES ('l1', 'Sales @18%');');
      db.close();

      const manifest: PluginManifest = {
        id: 'sales-check',
        name: 'Sales Check',
        version: '1.0.0',
        capability: 'custom_report',
        payload: { sql: 'SELECT id, name FROM ledgers' },
      } as unknown as PluginManifest;

      const result = await runPlugin({ dbPath }, manifest);
      expect(result.status).toBe('ok');
      expect(result.rowCount).toBe(1);
      expect(result.rows[0]?.name).toBe('Sales @18%');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
