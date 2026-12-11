import * as fs from 'fs';
import * as path from 'path';

let pendingCompanyFile: string | null = null;
let explicitlyClosedCompany = false;

/**
 * Extracts a `.lekha` company file path from an Electron argv array (e.g.
 * when a user double-clicks a file in Windows Explorer or passes it on CLI).
 */
export function extractLekhaFileArg(argv: string[]): string | null {
  for (const raw of argv) {
    if (!raw || raw.startsWith('-')) continue;
    const trimmed = raw.trim().replace(/^["']|["']$/g, '');
    if (!trimmed.toLowerCase().endsWith('.lekha')) continue;
    const resolved = path.resolve(trimmed);
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      return resolved;
    }
  }
  return null;
}

export function setPendingCompanyFile(filePath: string | null): void {
  pendingCompanyFile = filePath ? path.resolve(filePath) : null;
}

export function peekPendingCompanyFile(): string | null {
  return pendingCompanyFile;
}

export function consumePendingCompanyFile(): string | null {
  const value = pendingCompanyFile;
  pendingCompanyFile = null;
  return value;
}

export function markCompanyExplicitlyClosed(): void {
  explicitlyClosedCompany = true;
}

export function clearCompanyExplicitlyClosed(): void {
  explicitlyClosedCompany = false;
}

export function isCompanyExplicitlyClosed(): boolean {
  return explicitlyClosedCompany;
}
