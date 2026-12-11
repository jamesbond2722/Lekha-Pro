/**
 * Strips Tally's imported period suffix such as " - (from 1-Apr-25)" or "(From 01-04-2025)"
 * so reports, headers, and printed Tax Invoices display a clean business name.
 */
export function stripCompanyPeriodSuffix(name?: string): string {
  if (!name) return '';
  return name.replace(/[\s-]*\(\s*from\s+[^)]+\)\s*$/i, '').trim();
}

export function getCompanyDisplayName(
  company?: { name?: string; tradeName?: string } | null
): string {
  const trade = stripCompanyPeriodSuffix(company?.tradeName);
  if (trade) return trade;
  return stripCompanyPeriodSuffix(company?.name);
}
