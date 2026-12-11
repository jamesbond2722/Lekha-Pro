import { rupeesToPaise } from '../utils/formatters';
import type { Voucher } from '../types';
import type { TrialBalanceItem } from '../services/accounting';
import type { IcaiReportLine } from '../../electron/engine/reports/icaiReports';

export type TextMatchMode = 'contains' | 'exact' | 'startsWith';
export type AmountOp = 'any' | 'gt' | 'lt' | 'eq' | 'between';
export type DrCrFilter = 'ALL' | 'Dr' | 'Cr';

export interface DayBookAdvancedCriteria {
  textMode: TextMatchMode;
  partyQuery: string;
  narrationQuery: string;
  voucherNoQuery: string;
  drCr: DrCrFilter;
  amountOp: AmountOp;
  minRupees: string;
  maxRupees: string;
}

export const EMPTY_DAYBOOK_ADVANCED: DayBookAdvancedCriteria = {
  textMode: 'contains',
  partyQuery: '',
  narrationQuery: '',
  voucherNoQuery: '',
  drCr: 'ALL',
  amountOp: 'any',
  minRupees: '',
  maxRupees: ''
};

export interface ReportRangeCriteria {
  query: string;
  textMode: TextMatchMode;
  groupName: string;
  drCr: DrCrFilter;
  amountOp: AmountOp;
  minRupees: string;
  maxRupees: string;
  hideZero: boolean;
}

export const EMPTY_REPORT_CRITERIA: ReportRangeCriteria = {
  query: '',
  textMode: 'contains',
  groupName: 'ALL',
  drCr: 'ALL',
  amountOp: 'any',
  minRupees: '',
  maxRupees: '',
  hideZero: false
};

export function matchesText(value: string | undefined | null, query: string, mode: TextMatchMode = 'contains'): boolean {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  const v = (value || '').trim().toLowerCase();
  if (mode === 'exact') return v === q;
  if (mode === 'startsWith') return v.startsWith(q);
  return v.includes(q);
}

export function matchesAmountPaise(amountPaise: number, op: AmountOp, minRupees: string, maxRupees: string): boolean {
  if (op === 'any') return true;
  const minVal = parseFloat(minRupees);
  const maxVal = parseFloat(maxRupees);
  const absAmt = Math.abs(Math.round(amountPaise || 0));

  if (op === 'gt') return Number.isFinite(minVal) ? absAmt > rupeesToPaise(minVal) : true;
  if (op === 'lt') return Number.isFinite(minVal) ? absAmt < rupeesToPaise(minVal) : true;
  if (op === 'eq') return Number.isFinite(minVal) ? absAmt === rupeesToPaise(minVal) : true;
  if (op === 'between') {
    const lowOk = Number.isFinite(minVal) ? absAmt >= rupeesToPaise(minVal) : true;
    const highOk = Number.isFinite(maxVal) ? absAmt <= rupeesToPaise(maxVal) : true;
    return lowOk && highOk;
  }
  return true;
}

export function matchesDayBookAdvanced(v: Voucher, adv: DayBookAdvancedCriteria): boolean {
  if (adv.voucherNoQuery.trim() && !matchesText(v.voucherNumber, adv.voucherNoQuery, adv.textMode)) {
    return false;
  }
  if (adv.narrationQuery.trim() && !matchesText(v.narration, adv.narrationQuery, adv.textMode)) {
    return false;
  }
  if (adv.partyQuery.trim()) {
    const partyOk = matchesText(v.partyName, adv.partyQuery, adv.textMode);
    const entryOk = (v.entries || []).some((e) => matchesText(e.ledgerName, adv.partyQuery, adv.textMode));
    if (!partyOk && !entryOk) return false;
  }
  if (adv.drCr !== 'ALL') {
    const hasSide = (v.entries || []).some((e) => e.type === adv.drCr);
    if (!hasSide) return false;
  }
  return matchesAmountPaise(v.totalAmountPaise, adv.amountOp, adv.minRupees, adv.maxRupees);
}

export function filterTrialBalanceItems(
  items: TrialBalanceItem[],
  c: ReportRangeCriteria,
  getAliases?: (name: string) => string[]
): TrialBalanceItem[] {
  return items.filter((item) => {
    const netClosing = Math.max(item.closingDrPaise, item.closingCrPaise);
    if (c.hideZero && netClosing === 0 && item.debitPaise === 0 && item.creditPaise === 0) return false;
    if (c.groupName !== 'ALL' && item.groupName !== c.groupName) return false;
    if (c.drCr === 'Dr' && item.closingDrPaise <= 0) return false;
    if (c.drCr === 'Cr' && item.closingCrPaise <= 0) return false;
    if (c.query.trim()) {
      const nameTerms = [item.ledgerName, ...(getAliases ? getAliases(item.ledgerName) : [])];
      const grpTerms = [item.groupName, ...(getAliases ? getAliases(item.groupName) : [])];
      const nameHit = nameTerms.some((t) => matchesText(t, c.query, c.textMode));
      const grpHit = grpTerms.some((t) => matchesText(t, c.query, c.textMode));
      if (!nameHit && !grpHit) return false;
    }
    return matchesAmountPaise(netClosing, c.amountOp, c.minRupees, c.maxRupees);
  });
}

export function filterStockSummaryRows<T extends { name: string; hsnCode: string; closingQtyMilli: number; closingValuePaise: number }>(
  rows: T[],
  c: ReportRangeCriteria,
  getAliases?: (name: string) => string[]
): T[] {
  return rows.filter((item) => {
    if (c.hideZero && item.closingQtyMilli === 0 && item.closingValuePaise === 0) return false;
    if (c.query.trim()) {
      const nameTerms = [item.name, ...(getAliases ? getAliases(item.name) : [])];
      const nameHit = nameTerms.some((t) => matchesText(t, c.query, c.textMode));
      const hsnHit = matchesText(item.hsnCode, c.query, c.textMode);
      if (!nameHit && !hsnHit) return false;
    }
    return matchesAmountPaise(item.closingValuePaise, c.amountOp, c.minRupees, c.maxRupees);
  });
}

export function filterIcaiReportLines(lines: IcaiReportLine[], c: ReportRangeCriteria): IcaiReportLine[] {
  if (!c.query.trim() && !c.hideZero && c.amountOp === 'any') return lines;
  return lines.filter((line) => {
    if (line.isHeader || line.isTotal) return true;
    if (c.hideZero && line.currentAmountPaise === 0 && line.previousAmountPaise === 0) return false;
    if (c.query.trim()) {
      const lineHit = matchesText(line.label, c.query, c.textMode);
      const ledgerHit = (line.ledgers || []).some((l) => matchesText(l.name, c.query, c.textMode));
      if (!lineHit && !ledgerHit) return false;
    }
    return matchesAmountPaise(line.currentAmountPaise, c.amountOp, c.minRupees, c.maxRupees);
  });
}
