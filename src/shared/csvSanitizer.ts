const DANGEROUS_PREFIX_RE = /^[\s"']*([=+\-@\t\r\uFF1D\uFF0B\uFF0D\uFF20\u2212])/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.length === 0) return s;
  if (DANGEROUS_PREFIX_RE.test(s)) {
    return `'${s}`;
  }
  return s;
}
