/**
 * Typing a few letters in the company switcher must find the company by its
 * name, its GSTIN or its file name. Kept pure so it can be tested without a
 * database or a window.
 */
export interface FilterableCompany {
  name: string;
  gstin?: string | null;
  fileName?: string | null;
}

export function filterCompanies<T extends FilterableCompany>(companies: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return companies;

  return companies.filter((company) =>
    [company.name, company.gstin, company.fileName]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(needle))
  );
}
