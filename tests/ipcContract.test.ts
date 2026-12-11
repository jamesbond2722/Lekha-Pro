import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

function collectFiles(dir: string, exts: RegExp, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      collectFiles(full, exts, out);
    } else if (exts.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Static IPC Contract Verification', () => {
  it('matches every ipcRenderer.invoke channel in preload.cjs to an ipcMain.handle in electron/', () => {
    const preloadPath = join(ROOT, 'electron', 'preload.cjs');
    if (!existsSync(preloadPath)) return;
    const preloadText = readFileSync(preloadPath, 'utf8');
    const invoked = new Set<string>();
    const invokeRe = /ipcRenderer\.invoke\(\s*['"]([^'"]+)['"]/g;
    let m: RegExpExecArray | null;
    while ((m = invokeRe.exec(preloadText)) !== null) {
      invoked.add(m[1]);
    }

    const handled = new Set<string>();
    const electronFiles = collectFiles(join(ROOT, 'electron'), /\.(ts|js|cjs)$/);
    const handleRe = /ipcMain\.handle\(\s*['"]([^'"]+)['"]/g;
    for (const f of electronFiles) {
      const txt = readFileSync(f, 'utf8');
      let hm: RegExpExecArray | null;
      while ((hm = handleRe.exec(txt)) !== null) {
        handled.add(hm[1]);
      }
    }

    const missing = [...invoked].filter((ch) => !handled.has(ch));
    expect(missing, `Unhandled IPC channels in preload.cjs: ${missing.join(', ')}`).toEqual([]);
  });

  it('matches every static runDbQuery(name) call in src/ to a router case in electron/db/queries/', () => {
    const srcFiles = collectFiles(join(ROOT, 'src'), /\.(ts|tsx)$/);
    const calledQueries = new Set<string>();
    const queryRe = /runDbQuery(?:<[^>]+>)?\(\s*['"]([^'"]+)['"]/g;
    for (const f of srcFiles) {
      const txt = readFileSync(f, 'utf8');
      let m: RegExpExecArray | null;
      while ((m = queryRe.exec(txt)) !== null) {
        calledQueries.add(m[1]);
      }
    }

    const routerCases = new Set<string>();
    const queryFiles = collectFiles(join(ROOT, 'electron', 'db', 'queries'), /\.(ts|js)$/);
    const caseRe = /case\s+['"]([^'"]+)['"]\s*:/g;
    for (const f of queryFiles) {
      const txt = readFileSync(f, 'utf8');
      let cm: RegExpExecArray | null;
      while ((cm = caseRe.exec(txt)) !== null) {
        routerCases.add(cm[1]);
      }
    }

    const missing = [...calledQueries].filter((q) => !routerCases.has(q));
    expect(missing, `Unrouted runDbQuery names in src/: ${missing.join(', ')}`).toEqual([]);
  });
});
