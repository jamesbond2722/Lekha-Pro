import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import type { TallyImportOptions, TallyImportSummary, TallyMonthCoverage } from '../../src/shared/tallyImportTypes';
import { getFyForIsoDate, syncFinancialYearsFromBooks } from './fyHelper';
import { alignActiveCompanyFyAfterImport } from './tallyOpeningSyncHelper';
import { generateIcaiBalanceSheetReport } from './reports/icaiReports';
import { diagnoseTrialBalanceDifference } from './reports/trialBalanceDiagnostics';
import { syncVoucherSeriesFromImportedVouchers } from './tallySeriesSync';

export interface ExistingTallyVoucherRow {
  id: string;
  total_paise: number;
  date: string;
  voucher_number: string;
  matchedByGuid: boolean;
}

export function findExistingTallyVoucher(
  db: SqliteDatabase,
  params: { guid?: string; voucherType: string; voucherNumber?: string; date: string }
): ExistingTallyVoucherRow | undefined {
  const cleanGuid = params.guid?.trim();
  if (cleanGuid) {
    const byGuid = db
      .prepare('SELECT id, total_paise, date, voucher_number FROM vouchers WHERE external_guid = ? LIMIT 1')
      .get(cleanGuid) as { id: string; total_paise: number; date: string; voucher_number: string } | undefined;
    if (byGuid) return { ...byGuid, matchedByGuid: true };
  }
  if (!params.voucherNumber) return undefined;
  const byNum = db
    .prepare('SELECT id, total_paise, date, voucher_number FROM vouchers WHERE LOWER(voucher_type) = LOWER(?) AND voucher_number = ? AND date = ? LIMIT 1')
    .get(params.voucherType, params.voucherNumber, params.date) as
    | { id: string; total_paise: number; date: string; voucher_number: string }
    | undefined;
  return byNum ? { ...byNum, matchedByGuid: false } : undefined;
}

export function resolveTallyVoucherAction(
  existing: ExistingTallyVoucherRow | undefined,
  newTotalPaise: number,
  newDate: string,
  newNumber: string | undefined,
  skipDuplicates: boolean
): 'insert' | 'update' | 'skip' {
  if (!existing) return 'insert';
  if (existing.matchedByGuid) {
    const unchanged =
      existing.total_paise === Math.round(newTotalPaise) &&
      existing.date === newDate &&
      (!newNumber || existing.voucher_number === newNumber);
    if (unchanged && skipDuplicates) return 'skip';
    return 'update';
  }
  return skipDuplicates ? 'skip' : 'insert';
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeImportMonthlyCoverage(vouchers: Array<{ date: string }>): TallyMonthCoverage[] {
  if (vouchers.length === 0) return [];
  const counts = new Map<string, number>();
  for (const v of vouchers) {
    if (!v.date || v.date.length < 7) continue;
    const mk = v.date.slice(0, 7);
    counts.set(mk, (counts.get(mk) || 0) + 1);
  }
  const latestDate = vouchers[vouchers.length - 1]?.date || '';
  const fy = getFyForIsoDate(latestDate);
  const startYear = Number(fy.startDate.slice(0, 4));
  const out: TallyMonthCoverage[] = [];
  for (let i = 0; i < 12; i++) {
    const mIdx = (3 + i) % 12; // Apr (3) -> Mar (2)
    const yr = mIdx >= 3 ? startYear : startYear + 1;
    const monthKey = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
    out.push({
      monthKey,
      label: `${MONTH_ABBR[mIdx]} ${yr}`,
      voucherCount: counts.get(monthKey) || 0
    });
  }
  return out;
}

export function finalizeTallyImportStatsAndAudit(opts: {
  db: SqliteDatabase;
  summary: TallyImportSummary;
  orderedVouchers: Array<{ date: string }>;
  openingIso: string | null;
  options: TallyImportOptions;
  performedBy: string;
}): void {
  const { db, summary, orderedVouchers, openingIso, options, performedBy } = opts;
  syncFinancialYearsFromBooks(db);
  syncVoucherSeriesFromImportedVouchers(db);
  summary.matchedPeriod = alignActiveCompanyFyAfterImport(
    db,
    orderedVouchers[orderedVouchers.length - 1]?.date || openingIso
  );
  summary.monthlyCoverage = computeImportMonthlyCoverage(orderedVouchers);
  const years = db.prepare('SELECT label FROM financial_years ORDER BY start_date ASC').all() as Array<{ label: string }>;
  summary.detectedYears = years.map((y) => y.label);
  summary.unmappedCount = generateIcaiBalanceSheetReport(db).unmappedAccounts.length;
  const diag = diagnoseTrialBalanceDifference(db, summary.matchedPeriod);
  summary.openingReconciliation = {
    openingDrPaise: diag.openingDrPaise,
    openingCrPaise: diag.openingCrPaise,
    openingDiffPaise: diag.openingDiffPaise,
    stockItemsOpeningPaise: diag.stockItemsOpeningPaise,
    stockLedgerOpeningPaise: diag.stockLedgerOpeningPaise
  };

  db.prepare(`
    INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by)
    VALUES (?, 'company_settings', 'current', 'update', ?, ?)
  `).run(
    `aud_${crypto.randomUUID().slice(0, 12)}`,
    JSON.stringify({
      event: 'tally_import',
      mode: options.mode,
      openingFyStartDate: openingIso,
      ledgersImported: summary.ledgersImported,
      stockItemsImported: summary.stockItemsImported,
      vouchersImported: summary.vouchersImported,
      vouchersUpdated: summary.vouchersUpdated || 0
    }),
    performedBy
  );
}
