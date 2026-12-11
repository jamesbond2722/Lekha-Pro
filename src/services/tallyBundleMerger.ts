import type { TallyDetectedYear, TallyMonthCoverage, TallyParsedBundle } from '../shared/tallyImportTypes';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildMonthlyCoverage(
  detectedYears: TallyDetectedYear[],
  vouchers: Array<{ date: string }>
): TallyMonthCoverage[] {
  if (detectedYears.length === 0 || vouchers.length === 0) return [];
  const counts = new Map<string, number>();
  for (const v of vouchers) {
    const mk = String(v.date || '').slice(0, 7);
    if (mk.length === 7) counts.set(mk, (counts.get(mk) || 0) + 1);
  }
  const firstFy = detectedYears[0];
  const lastFy = detectedYears[detectedYears.length - 1];
  const [sy, sm] = firstFy.startDate.split('-').map(Number);
  const [ey, em] = lastFy.endDate.split('-').map(Number);
  const out: TallyMonthCoverage[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 36) {
    guard += 1;
    const mk = `${y}-${String(m).padStart(2, '0')}`;
    out.push({
      monthKey: mk,
      label: `${MONTH_SHORT[m - 1] || mk} ${String(y).slice(-2)}`,
      voucherCount: counts.get(mk) || 0
    });
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

function fyForDate(isoDate: string): Omit<TallyDetectedYear, 'voucherCount'> {
  const [yStr, mStr] = isoDate.slice(0, 10).split('-');
  const y = parseInt(yStr, 10) || 2024;
  const m = parseInt(mStr, 10) || 4;
  const startYear = m >= 4 ? y : y - 1;
  const endYear = startYear + 1;
  return {
    id: `fy_${startYear}_${String(endYear).slice(-2)}`,
    label: `FY ${startYear}-${String(endYear).slice(-2)}`,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`
  };
}

export function finalizeParsedBundle(
  partial: Omit<TallyParsedBundle, 'detectedYears' | 'unbalancedVouchers' | 'missingLedgerRefs' | 'warnings'>
): TallyParsedBundle {
  const yearMap = new Map<string, TallyDetectedYear>();
  const ledgerSet = new Set(partial.ledgers.map((l) => l.name.toLowerCase()));
  const missingSet = new Set<string>();
  const unbalancedVouchers: TallyParsedBundle['unbalancedVouchers'] = [];
  let earliestVoucherDate: string | undefined;
  let latestVoucherDate: string | undefined;

  for (const v of partial.vouchers) {
    if (!earliestVoucherDate || v.date < earliestVoucherDate) earliestVoucherDate = v.date;
    if (!latestVoucherDate || v.date > latestVoucherDate) latestVoucherDate = v.date;
    const fy = fyForDate(v.date);
    const prev = yearMap.get(fy.id);
    yearMap.set(fy.id, { ...fy, voucherCount: (prev?.voucherCount || 0) + 1 });

    const dr = v.entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const cr = v.entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    if (!v.isCancelled && dr !== cr) {
      unbalancedVouchers.push({ voucherNumber: v.voucherNumber, date: v.date, drPaise: dr, crPaise: cr });
    }
    for (const ent of v.entries) {
      if (!ledgerSet.has(ent.ledgerName.toLowerCase())) {
        missingSet.add(ent.ledgerName);
      }
    }
  }

  const detectedYears = Array.from(yearMap.values()).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const monthlyCoverage = buildMonthlyCoverage(detectedYears, partial.vouchers);
  const openingDrPaise = partial.ledgers
    .filter((l) => l.openingBalanceType === 'Dr' && l.openingBalancePaise > 0)
    .reduce((s, l) => s + l.openingBalancePaise, 0);
  const openingCrPaise = partial.ledgers
    .filter((l) => l.openingBalanceType === 'Cr' && l.openingBalancePaise > 0)
    .reduce((s, l) => s + l.openingBalancePaise, 0);
  const stockOpeningValuePaise = partial.stockItems.reduce((s, i) => s + (i.openingValuePaise || 0), 0);
  const warnings: string[] = [];
  if (monthlyCoverage.length >= 12) {
    const emptyMonths = monthlyCoverage.filter((m) => m.voucherCount === 0).length;
    const activeMonths = monthlyCoverage.length - emptyMonths;
    if (emptyMonths >= 6 && activeMonths <= 2) {
      warnings.push(
        `All ${partial.vouchers.length} imported voucher(s) fall in ${activeMonths} month(s) (${earliestVoucherDate} to ${latestVoucherDate}), leaving ${emptyMonths} month(s) empty. If exporting Day Book from your previous software, press Alt+F2 to set the full FY period so balances match.`
      );
    }
  }
  if (unbalancedVouchers.length > 0) {
    warnings.push(`${unbalancedVouchers.length} voucher(s) have unequal Debit and Credit totals.`);
  }
  if (openingDrPaise !== openingCrPaise) {
    const rawDiff = Math.abs(openingDrPaise - openingCrPaise);
    if (openingCrPaise > openingDrPaise && stockOpeningValuePaise > 0) {
      const netDiffAfterStock = Math.abs((openingCrPaise - openingDrPaise) - stockOpeningValuePaise);
      if (netDiffAfterStock <= 100) {
        // Opening Stock accounts for the Cr > Dr difference
      } else if (netDiffAfterStock < rawDiff) {
        warnings.push(
          `Opening Stock of ₹${(stockOpeningValuePaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} will be synced automatically; remaining opening balance difference is ₹${(netDiffAfterStock / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Dr vs Cr).`
        );
      } else {
        warnings.push(
          `Source ledger opening balances differ by ₹${(rawDiff / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Dr vs Cr). Verify Opening Stock or Profit & Loss A/c carried forward.`
        );
      }
    } else {
      warnings.push(
        `Source ledger opening balances differ by ₹${(rawDiff / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Dr vs Cr). Verify Opening Stock or Profit & Loss A/c carried forward.`
      );
    }
  }
  if (missingSet.size > 0) {
    warnings.push(
      `${missingSet.size} ledger name(s) in transactions were not in the Master XML (will link existing company ledgers or auto-create if selected).`
    );
  }

  return {
    ...partial,
    detectedYears,
    earliestVoucherDate,
    latestVoucherDate,
    openingDrPaise,
    openingCrPaise,
    stockOpeningValuePaise,
    monthlyCoverage,
    unbalancedVouchers,
    missingLedgerRefs: Array.from(missingSet),
    warnings
  };
}

function mergeLedgersPreserveOpening(items: TallyParsedBundle['ledgers']): TallyParsedBundle['ledgers'] {
  const map = new Map<string, TallyParsedBundle['ledgers'][number]>();
  for (const it of items) {
    const k = it.name.trim().toLowerCase();
    const prev = map.get(k);
    if (!prev) {
      map.set(k, it);
      continue;
    }
    const keepPrevOpening = prev.openingBalancePaise > 0 && it.openingBalancePaise === 0;
    map.set(k, {
      ...prev,
      ...it,
      alias: it.alias || prev.alias,
      parent: it.parent !== 'Suspense A/c' ? it.parent : prev.parent,
      openingBalancePaise: keepPrevOpening ? prev.openingBalancePaise : it.openingBalancePaise,
      openingBalanceType: keepPrevOpening ? prev.openingBalanceType : it.openingBalanceType,
      gstin: it.gstin || prev.gstin,
      state: it.state || prev.state,
      address: it.address || prev.address,
      phone: it.phone || prev.phone,
      email: it.email || prev.email,
      pan: it.pan || prev.pan
    });
  }
  return Array.from(map.values());
}

export function mergeTallyBundles(bundles: TallyParsedBundle[]): TallyParsedBundle {
  const dedupeBy = <T>(items: T[], keyFn: (item: T) => string): T[] => {
    const map = new Map<string, T>();
    for (const it of items) {
      map.set(keyFn(it), it);
    }
    return Array.from(map.values());
  };

  const profiles = bundles.map((b) => b.companyProfile).filter(Boolean);
  const mergedProfile =
    profiles.length > 0
      ? profiles.reduce((acc, cur) => ({
          name: cur?.name || acc?.name,
          mailingName: cur?.mailingName || acc?.mailingName,
          gstin: cur?.gstin || acc?.gstin,
          pan: cur?.pan || acc?.pan,
          state: cur?.state || acc?.state,
          pincode: cur?.pincode || acc?.pincode,
          address: cur?.address || acc?.address,
          phone: cur?.phone || acc?.phone,
          email: cur?.email || acc?.email,
          booksFrom: cur?.booksFrom || acc?.booksFrom
        }))
      : undefined;

  return finalizeParsedBundle({
    companyName: bundles.find((b) => b.companyName)?.companyName,
    companyProfile: mergedProfile,
    booksFrom: bundles.map((b) => b.booksFrom).filter(Boolean).sort()[0],
    groups: dedupeBy(bundles.flatMap((b) => b.groups), (g) => g.name.toLowerCase()),
    units: dedupeBy(bundles.flatMap((b) => b.units), (u) => u.symbol.toLowerCase()),
    stockGroups: dedupeBy(bundles.flatMap((b) => b.stockGroups), (sg) => sg.name.toLowerCase()),
    godowns: dedupeBy(bundles.flatMap((b) => b.godowns), (gd) => gd.name.toLowerCase()),
    ledgers: mergeLedgersPreserveOpening(bundles.flatMap((b) => b.ledgers)),
    stockItems: dedupeBy(bundles.flatMap((b) => b.stockItems), (si) => si.name.toLowerCase()),
    vouchers: dedupeBy(
      bundles.flatMap((b) => b.vouchers),
      (v) => v.guid || `${v.voucherType}|${v.voucherNumber}|${v.date}`
    ),
    logs: bundles.flatMap((b) => b.logs)
  });
}
