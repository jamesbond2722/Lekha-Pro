import { Ledger, StockItem, Voucher } from '../../types';
import { calculateAllLedgerBalances, type LedgerBalance } from '../../services/accounting';

export type DashboardPeriod = 'month' | 'quarter' | 'fy' | 'all';

export interface DateRange {
  startDate: string;
  endDate: string;
}

/** Today's date as YYYY-MM-DD in local time. */
function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * Determine the effective reference date for period filtering.
 * If currentDate has matching vouchers, use it; otherwise use the date of the latest voucher.
 * When there is nothing to reference, use today - never an invented date.
 */
export function getReferenceDate(currentDate?: string, vouchers?: Voucher[]): string {
  if (currentDate && vouchers && vouchers.length > 0) {
    const hasMatch = vouchers.some((v) => v.date.startsWith(currentDate.slice(0, 7)));
    if (hasMatch) return currentDate;
    // Fall back to latest voucher date
    const sorted = [...vouchers].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0].date;
  }
  return currentDate || todayIso();
}

/**
 * Calculate the start and end dates for a given period and reference date.
 */
export function getPeriodDateRange(period: DashboardPeriod, refDate: string): DateRange {
  const [yearStr, monthStr] = refDate.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10); // 1 to 12

  if (period === 'month') {
    const start = `${yearStr}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const end = `${yearStr}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { startDate: start, endDate: end };
  }

  if (period === 'quarter') {
    // Indian FY Quarters: Q1 (Apr-Jun), Q2 (Jul-Sep), Q3 (Oct-Dec), Q4 (Jan-Mar)
    let qStartMonth = 4;
    let qEndMonth = 6;
    const qYear = year;

    if (month >= 4 && month <= 6) {
      qStartMonth = 4;
      qEndMonth = 6;
    } else if (month >= 7 && month <= 9) {
      qStartMonth = 7;
      qEndMonth = 9;
    } else if (month >= 10 && month <= 12) {
      qStartMonth = 10;
      qEndMonth = 12;
    } else {
      qStartMonth = 1;
      qEndMonth = 3;
    }

    const start = `${qYear}-${String(qStartMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(qYear, qEndMonth, 0).getDate();
    const end = `${qYear}-${String(qEndMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { startDate: start, endDate: end };
  }

  if (period === 'fy') {
    // Indian Financial Year: Apr 1 of starting year to Mar 31 of next year
    const fyStartYear = month >= 4 ? year : year - 1;
    const fyEndYear = fyStartYear + 1;
    return {
      startDate: `${fyStartYear}-04-01`,
      endDate: `${fyEndYear}-03-31`
    };
  }

  // 'all'
  return {
    startDate: '1970-01-01',
    endDate: '2099-12-31'
  };
}

export function filterVouchersByPeriod(
  vouchers: Voucher[],
  period: DashboardPeriod,
  refDate: string
): Voucher[] {
  if (period === 'all') return vouchers;
  const { startDate, endDate } = getPeriodDateRange(period, refDate);
  return vouchers.filter((v) => v.date >= startDate && v.date <= endDate);
}

export interface PartyOutstanding {
  ledgerId: string;
  name: string;
  cityOrState: string;
  balancePaise: number;
}

export interface DashboardMetrics {
  totalLiquidPaise: number;
  ledgerBalances: Record<string, LedgerBalance>;
  receivablesPaise: number;
  payablesPaise: number;
  oldestOverdueHint: string;
  periodSalesPaise: number;
  periodPurchasesPaise: number;
  periodGstOutputPaise: number;
  periodGstInputPaise: number;
  netGstPayablePaise: number;
  topDebtors: PartyOutstanding[];
  topCreditors: PartyOutstanding[];
  lowStockItems: StockItem[];
}

export function calculateDashboardMetrics(
  ledgers: Ledger[],
  vouchers: Voucher[],
  stockItems: StockItem[],
  period: DashboardPeriod,
  refDate: string
): DashboardMetrics {
  const balances = calculateAllLedgerBalances(ledgers, vouchers);

  // 1. Liquid Funds (Bank + Cash)
  let totalLiquidPaise = 0;
  for (const l of ledgers) {
    if (l.isBankOrCash) {
      const b = balances[l.id];
      if (b) {
        totalLiquidPaise += b.closingType === 'Dr' ? b.closingBalancePaise : -b.closingBalancePaise;
      }
    }
  }

  // 2. Receivables (Sundry Debtors Dr) and Payables (Sundry Creditors Cr)
  let receivablesPaise = 0;
  let payablesPaise = 0;
  const debtorsList: PartyOutstanding[] = [];
  const creditorsList: PartyOutstanding[] = [];

  for (const l of ledgers) {
    const b = balances[l.id];
    if (!b) continue;

    const isDebtor = l.groupId === 'grp_sundry_debtors' || l.groupName?.toLowerCase().includes('debtor');
    const isCreditor = l.groupId === 'grp_sundry_creditors' || l.groupName?.toLowerCase().includes('creditor');

    if (isDebtor && b.closingType === 'Dr' && b.closingBalancePaise > 0) {
      receivablesPaise += b.closingBalancePaise;
      debtorsList.push({
        ledgerId: l.id,
        name: l.name,
        cityOrState: l.state || l.address?.split(',')[1]?.trim() || 'Debtor',
        balancePaise: b.closingBalancePaise
      });
    } else if (isCreditor && b.closingType === 'Cr' && b.closingBalancePaise > 0) {
      payablesPaise += b.closingBalancePaise;
      creditorsList.push({
        ledgerId: l.id,
        name: l.name,
        cityOrState: l.state || l.address?.split(',')[1]?.trim() || 'Creditor',
        balancePaise: b.closingBalancePaise
      });
    }
  }

  debtorsList.sort((a, b) => b.balancePaise - a.balancePaise);
  creditorsList.sort((a, b) => b.balancePaise - a.balancePaise);

  // 3. Oldest overdue hint from pending debtors.
  // An empty company must say so, not claim that every account is settled.
  let oldestOverdueHint: string;
  if (debtorsList.length === 0) {
    oldestOverdueHint = vouchers.length === 0
      ? 'No entries yet. Press F8 to record your first sale.'
      : 'Nothing to receive right now';
  } else {
    const debtorIds = new Set(debtorsList.map((d) => d.ledgerId));
    const debtorSales = vouchers
      .filter((v) => v.voucherType === 'Sales' && v.partyLedgerId && debtorIds.has(v.partyLedgerId))
      .sort((a, b) => a.date.localeCompare(b.date));

    if (debtorSales.length > 0) {
      const oldestDate = debtorSales[0].date;
      oldestOverdueHint = `Oldest invoice pending from ${oldestDate}`;
    } else {
      oldestOverdueHint = 'Pending receivables on account';
    }
  }

  // 4. Period-filtered Sales, Purchases, and GST
  const periodVouchers = filterVouchersByPeriod(vouchers, period, refDate);

  let periodSalesPaise = 0;
  let periodPurchasesPaise = 0;
  let periodGstOutputPaise = 0;
  let periodGstInputPaise = 0;

  for (const v of periodVouchers) {
    if (v.voucherType === 'Sales') {
      const total = v.totalAmountPaise ?? v.entries.find((e) => e.type === 'Dr')?.amountPaise ?? 0;
      periodSalesPaise += total;
      periodGstOutputPaise += (v.cgstTotalPaise || 0) + (v.sgstTotalPaise || 0) + (v.igstTotalPaise || 0);
    } else if (v.voucherType === 'Purchase') {
      const total = v.totalAmountPaise ?? v.entries.find((e) => e.type === 'Cr')?.amountPaise ?? 0;
      periodPurchasesPaise += total;
      periodGstInputPaise += (v.cgstTotalPaise || 0) + (v.sgstTotalPaise || 0) + (v.igstTotalPaise || 0);
    }
  }

  const netGstPayablePaise = periodGstOutputPaise - periodGstInputPaise;

  // 5. Low-stock items
  const lowStockItems = stockItems
    .filter((item) => item.currentQty <= (item.minStockLevel ?? 10))
    .sort((a, b) => a.currentQty - b.currentQty);

  return {
    totalLiquidPaise,
    ledgerBalances: balances,
    receivablesPaise,
    payablesPaise,
    oldestOverdueHint,
    periodSalesPaise,
    periodPurchasesPaise,
    periodGstOutputPaise,
    periodGstInputPaise,
    netGstPayablePaise,
    topDebtors: debtorsList.slice(0, 5),
    topCreditors: creditorsList.slice(0, 5),
    lowStockItems: lowStockItems.slice(0, 5)
  };
}
