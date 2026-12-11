import { useMemo } from 'react';
import type { Godown, Ledger, StockCategory, StockItem, Unit } from '../../types';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useTranslation } from '../../i18n/LanguageContext';

export function useFilteredMasters(params: {
  search: string;
  ledgers: Ledger[];
  stockItems: StockItem[];
  categories: StockCategory[];
  godowns: Godown[];
  units: Unit[];
}) {
  const { search, ledgers, stockItems, categories, godowns, units } = params;
  const { tm } = useTranslation();
  const debouncedSearch = useDebouncedValue(search, 160);
  const q = debouncedSearch.trim().toLowerCase();

  const filteredLedgers = useMemo(
    () =>
      q
        ? ledgers.filter((l) => {
            const loc = tm(l.name, l.localName).toLowerCase();
            const grpLoc = l.groupName ? tm(l.groupName).toLowerCase() : '';
            return (
              l.name.toLowerCase().includes(q) ||
              loc.includes(q) ||
              (l.localName && l.localName.toLowerCase().includes(q)) ||
              (l.groupName && l.groupName.toLowerCase().includes(q)) ||
              grpLoc.includes(q) ||
              (l.gstin && l.gstin.toLowerCase().includes(q))
            );
          })
        : ledgers,
    [ledgers, q, tm]
  );

  const filteredStock = useMemo(
    () =>
      q
        ? stockItems.filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              tm(s.name, s.localName).toLowerCase().includes(q) ||
              (s.hsnCode || '').toLowerCase().includes(q)
          )
        : stockItems,
    [stockItems, q, tm]
  );

  const filteredCategories = useMemo(
    () =>
      q
        ? categories.filter((c) => c.name.toLowerCase().includes(q) || tm(c.name).toLowerCase().includes(q))
        : categories,
    [categories, q, tm]
  );

  const filteredGodowns = useMemo(
    () =>
      q
        ? godowns.filter(
            (g) =>
              g.name.toLowerCase().includes(q) ||
              tm(g.name, g.localName).toLowerCase().includes(q) ||
              (g.location && g.location.toLowerCase().includes(q))
          )
        : godowns,
    [godowns, q, tm]
  );

  const filteredUnits = useMemo(
    () =>
      q
        ? units.filter(
            (u) =>
              u.symbol.toLowerCase().includes(q) ||
              tm(u.symbol).toLowerCase().includes(q) ||
              (u.formalName && (u.formalName.toLowerCase().includes(q) || tm(u.formalName).toLowerCase().includes(q)))
          )
        : units,
    [units, q, tm]
  );

  return {
    filteredLedgers,
    filteredStock,
    filteredCategories,
    filteredGodowns,
    filteredUnits
  };
}
