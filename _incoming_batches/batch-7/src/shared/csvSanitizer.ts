/**
 * csvSanitizer.ts
 * ---------------------------------------------------------------------------
 * Single source of truth for CSV cell sanitization. Prefixes leading formula
 * characters with a single quote to defeat CSV injection in Excel / LibreOffice.
 *
 * Used by:
 *   - electron/engine/gst/gstr2bTabularParser.ts (export)
 *   - electron/engine/plugin/pluginRunner.ts
 *   - src/components/plugin/PluginReportRunnerView.tsx
 *   - electron/db/queries/gstr2bDomainHandlers.ts
 *
 * The old location `gstr2bTabularParser.sanitizeCsvCell` is kept as a
 * re-export so existing imports keep working.
 * ---------------------------------------------------------------------------
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.length === 0) return s;
  const first = s[0];
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === '\t' || first === '\r') {
    return `'${s}`;
  }
  return s;
}