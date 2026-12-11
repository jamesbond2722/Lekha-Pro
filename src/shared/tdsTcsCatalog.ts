import { TDS_TCS_SECTIONS, type TdsTcsKind, type TdsTcsSectionDef, type TdsTcsVersion } from './tdsTcsCatalogData';

export type { TdsTcsKind, TdsTcsSectionDef, TdsTcsVersion };
export { TDS_TCS_SECTIONS };

function versionMatchesDate(v: TdsTcsVersion, onDate: string): boolean {
  if (v.validFrom && onDate < v.validFrom) return false;
  if (v.validTo && onDate > v.validTo) return false;
  return true;
}

export function findTdsTcsSection(
  code: string,
  onDate?: string
): { def: TdsTcsSectionDef; version: TdsTcsVersion } | undefined {
  const normalizedCode = code === '206C_1' ? '206C_1_SCRAP' : code;
  const def = TDS_TCS_SECTIONS.find((s) => s.code === normalizedCode);
  if (!def) return undefined;
  const dateStr = (onDate || '2026-04-01').slice(0, 10);
  const version = def.versions.find((v) => versionMatchesDate(v, dateStr));
  if (!version) return undefined;
  return { def, version };
}

export function listActiveTdsTcsSections(
  kind: TdsTcsKind,
  onDate?: string
): Array<{ def: TdsTcsSectionDef; version: TdsTcsVersion }> {
  const dateStr = (onDate || '2026-04-01').slice(0, 10);
  const out: Array<{ def: TdsTcsSectionDef; version: TdsTcsVersion }> = [];
  for (const def of TDS_TCS_SECTIONS) {
    if (def.kind !== kind) continue;
    const version = def.versions.find((v) => versionMatchesDate(v, dateStr));
    if (version) out.push({ def, version });
  }
  return out;
}

export function sectionLabel(def: TdsTcsSectionDef, onDate: string): string {
  const dateStr = (onDate || '2026-04-01').slice(0, 10);
  const fallbackNew = def.kind === 'TCS' ? 'Sec 394' : 'Sec 393';
  const newText = def.newRef || fallbackNew;
  if (dateStr >= '2026-04-01') {
    return `${newText} (was ${def.oldSection}) — ${def.label}`;
  }
  return `${def.oldSection} (${newText}) — ${def.label}`;
}
