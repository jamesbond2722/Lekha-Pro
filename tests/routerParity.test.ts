/**
 * LekhaPro: Phase P1 — Router Parity Guard (Rule R4)
 * Ensures every plugin/domain query handled by sub-routers or called by UI
 * is properly forwarded in domainQueryRouter.ts / queries/index.ts.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..');

function extractCases(filePath: string): Set<string> {
  const txt = fs.readFileSync(filePath, 'utf8');
  const out = new Set<string>();
  const re = /case\s+['"]([a-zA-Z0-9_:-]+)['"]\s*:/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(txt)) !== null) out.add(m[1]);
  return out;
}

describe('Phase P1 (Rule R4): Query router parity', () => {
  it('forwards every pluginDomainRouter case in domainQueryRouter.ts', () => {
    const pluginCases = extractCases(path.join(ROOT, 'electron/db/queries/pluginDomainRouter.ts'));
    const dqrCases = extractCases(path.join(ROOT, 'electron/db/queries/domainQueryRouter.ts'));
    const missing = [...pluginCases].filter((c) => !dqrCases.has(c));
    expect(missing).toEqual([]);
  });

  it('forwards every statutoryDomainRouter case in domainQueryRouter.ts', () => {
    const statCases = extractCases(path.join(ROOT, 'electron/db/queries/statutoryDomainRouter.ts'));
    const dqrCases = extractCases(path.join(ROOT, 'electron/db/queries/domainQueryRouter.ts'));
    const missing = [...statCases].filter((c) => !dqrCases.has(c));
    expect(missing).toEqual([]);
  });

  it('has no direct navigator.clipboard calls outside src/utils/copyText.ts', () => {
    const bad: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(e.name) && !full.endsWith(path.join('utils', 'copyText.ts'))) {
          if (/navigator\.clipboard\b/.test(fs.readFileSync(full, 'utf8'))) bad.push(full);
        }
      }
    };
    walk(path.join(ROOT, 'src'));
    expect(bad).toEqual([]);
  });
});
