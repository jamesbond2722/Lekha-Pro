import * as fs from 'fs';
import * as path from 'path';
import { ReportDef } from './reportDefTypes';
import { getAssetPath } from '../../db/assetPaths';

let cachedDefinitions: Map<string, ReportDef> | null = null;

function getDefsDirectory(): string {
  const localDefsPath = path.resolve(__dirname, 'defs');
  if (fs.existsSync(localDefsPath)) {
    return localDefsPath;
  }
  const assetDefs = getAssetPath('defs');
  if (fs.existsSync(assetDefs)) {
    return assetDefs;
  }
  const altDefsPath = path.resolve(__dirname, '../electron/engine/reports/defs');
  if (fs.existsSync(altDefsPath)) {
    return altDefsPath;
  }
  return localDefsPath;
}

export function loadAllReportDefinitions(): ReportDef[] {
  if (cachedDefinitions) {
    return Array.from(cachedDefinitions.values());
  }

  const defsMap = new Map<string, ReportDef>();
  const dir = getDefsDirectory();

  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
    for (const file of files) {
      try {
        const fullPath = path.join(dir, file);
        const content = fs.readFileSync(fullPath, 'utf8');
        const def = JSON.parse(content) as ReportDef;
        if (def && def.id) {
          defsMap.set(def.id, def);
        }
      } catch (err) {
        console.error(`Failed to load report definition ${file}:`, err);
      }
    }
  }

  cachedDefinitions = defsMap;
  return Array.from(defsMap.values());
}

export function getReportDefinition(id: string): ReportDef | null {
  if (!cachedDefinitions) {
    loadAllReportDefinitions();
  }
  return cachedDefinitions?.get(id) ?? null;
}

export function registerReportDefinition(def: ReportDef): void {
  if (!cachedDefinitions) {
    loadAllReportDefinitions();
  }
  cachedDefinitions?.set(def.id, def);
}

export function clearReportDefinitionCache(): void {
  cachedDefinitions = null;
}
