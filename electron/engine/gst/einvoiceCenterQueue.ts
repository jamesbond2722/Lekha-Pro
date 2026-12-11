/**
 * LekhaPro: Phase 5A — E-Invoice Center Queue & Tab Classifier
 * Loads eligible Sales / Credit Note / Debit Note vouchers from SQLite,
 * runs applicability + readiness + reporting-window checks, and assigns each row
 * to `to_upload`, `waiting`, `done`, or `problems`. Never fabricates rows.
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import { evaluateCompanyGstApplicability, loadGstThresholds } from './applicabilityFacts';
import { evaluateEinvoiceApplicability, type EinvoiceVoucherSupplyCategory } from './einvoiceApplicabilityAdvisor';
import { checkEinvoiceReadiness } from './einvoiceReadinessChecker';
import { loadEinvoiceInputFromDb } from './einvoiceDbLoader';
import type { EinvoiceReadinessResult } from './einvoiceTypes';

export type EinvoiceCenterTab = 'to_upload' | 'waiting' | 'done' | 'problems';

export interface EinvoiceCenterRow {
  voucherId: string;
  date: string;
  voucherType: string;
  voucherNumber: string;
  partyLedgerId: string | null;
  partyName: string;
  partyGstin: string;
  totalPaise: number;
  tab: EinvoiceCenterTab;
  readiness: EinvoiceReadinessResult;
  daysLeftToReport: number | null;
  irn: string | null;
  irnAckNo: string | null;
  problemCode: string | null;
  problemMsg: string | null;
  exportedAt: string | null;
  exportBatchId: string | null;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${toIso.slice(0, 10)}T00:00:00Z`).getTime();
  return Number.isNaN(a) || Number.isNaN(b) ? 0 : Math.floor((b - a) / 86_400_000);
}

export function listEinvoiceCenterItems(
  db: SqliteDatabase,
  options?: { fromDate?: string; toDate?: string; asOfDate?: string }
): EinvoiceCenterRow[] {
  const asOf = options?.asOfDate || new Date().toISOString().slice(0, 10);
  const compApp = evaluateCompanyGstApplicability(db, asOf);
  const { map: th } = loadGstThresholds(db);

  const conds = [
    'v.is_cancelled = 0',
    'COALESCE(v.is_optional, 0) = 0',
    "v.voucher_type IN ('Sales', 'Credit Note', 'Debit Note')"
  ];
  const sqlParams: any[] = [];
  if (options?.fromDate) {
    conds.push('v.date >= ?');
    sqlParams.push(options.fromDate);
  }
  if (options?.toDate) {
    conds.push('v.date <= ?');
    sqlParams.push(options.toDate);
  }

  const rows = db
    .prepare(
      `SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code
       FROM vouchers v
       LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
       WHERE ${conds.join(' AND ')}
       ORDER BY v.date DESC, v.voucher_number DESC`
    )
    .all(...sqlParams) as any[];

  const out: EinvoiceCenterRow[] = [];

  for (const v of rows) {
    const pGstin = (v.party_gstin || '').trim().toUpperCase();
    const pState = (v.party_state_code || pGstin.slice(0, 2) || '').trim().padStart(2, '0');
    const supplyCategory: EinvoiceVoucherSupplyCategory =
      pState === '96' ? ((v.igst_paise || 0) > 0 ? 'EXPWP' : 'EXPWOP') :
      pState === '97' ? ((v.igst_paise || 0) > 0 ? 'SEZWP' : 'SEZWOP') :
      pGstin ? 'B2B' : 'B2C';

    const advisor = evaluateEinvoiceApplicability(
      compApp.profile,
      {
        voucherType: v.voucher_type,
        voucherNumber: v.voucher_number,
        voucherDate: v.date,
        asOfDate: asOf,
        isCancelled: Boolean(v.is_cancelled),
        isRcm: Boolean(v.is_rcm),
        supplyCategory,
        recipientGstin: pGstin || null,
        totalInvoicePaise: Math.round(v.total_paise || 0)
      },
      th
    );

    const rawStatus = String(v.einvoice_status || 'PENDING').toUpperCase();
    const hasIrn = Boolean((v.irn || '').trim());
    if (advisor.status === 'NOT_REQUIRED' && !hasIrn && rawStatus === 'PENDING') {
      continue;
    }

    const input = loadEinvoiceInputFromDb(db, v.id, asOf);
    const readiness = checkEinvoiceReadiness(input);

    const daysLeftToReport =
      advisor.reportingWindowDays !== null && v.date
        ? advisor.reportingWindowDays - daysBetweenIso(v.date, asOf)
        : null;

    const tab: EinvoiceCenterTab =
      hasIrn || rawStatus === 'DONE'
        ? 'done'
        : rawStatus === 'WAITING'
          ? 'waiting'
          : rawStatus === 'PROBLEMS'
            ? 'problems'
            : 'to_upload';

    out.push({
      voucherId: v.id,
      date: v.date,
      voucherType: v.voucher_type,
      voucherNumber: v.voucher_number,
      partyLedgerId: v.party_ledger_id || null,
      partyName: v.party_name || 'Unknown Party',
      partyGstin: pGstin,
      totalPaise: Math.round(v.total_paise || 0),
      tab,
      readiness,
      daysLeftToReport,
      irn: v.irn || null,
      irnAckNo: v.irn_ack_no || null,
      problemCode: v.einvoice_problem_code || null,
      problemMsg: v.einvoice_problem_msg || null,
      exportedAt: v.einvoice_exported_at || null,
      exportBatchId: v.einvoice_export_batch_id || null
    });
  }

  return out;
}
