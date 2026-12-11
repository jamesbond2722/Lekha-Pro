import { filterAndRankByQuery } from '../utils/universalSearch';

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
  return filterAndRankByQuery(
    companies,
    query,
    (company) => company.name,
    (company) => [company.gstin, company.fileName]
  );
}
