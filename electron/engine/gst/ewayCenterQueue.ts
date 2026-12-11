/**
 * LekhaPro: Phase 7A-3 — E-Way Bill Center Queue & Tab Classifier
 * Loads eligible non-cancelled goods-movement vouchers from SQLite, evaluates
 * per-state intra-state / inter-state thresholds via Phase 7A-1 advisor and
 * readiness via Phase 7A-2 checker, and classifies rows into real tabs:
 * `to_generate`, `active`, `expiring_soon`, `expired`, `problems`.
 * Never fabricates rows. Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import { loadGstThresholds } from './applicabilityFacts';
import { evaluateEwayApplicability, type EwayMovementScenario } from './ewayApplicabilityAdvisor';
import { loadEwayInputFromDb } from './ewayDbLoader';
import { checkEwayReadiness } from './ewayReadinessChecker';
import type { EwayReadinessResult } from './ewayTypes';
import { evaluateEwayExpiryStatus } from '../../../src/shared/ewayExpiryTracker';

export type EwayCenterTab = 'to_generate' | 'active' | 'expiring_soon' | 'expired' | 'problems';

export interface EwayCenterRow {
  voucherId: string;
  date: string;
  voucherType: string;
  voucherNumber: string;
  partyLedgerId: string | null;
  partyName: string;
  partyGstin: string;
  totalPaise: number;
  thresholdPaise: number;
  advisorStatus: string;
  advisorReason: string;
  tab: EwayCenterTab;
  readiness: EwayReadinessResult;
  ewayBillNo: string | null;
  ewayBillDate: string | null;
  ewayValidUpto: string | null;
  hoursRemaining: number | null;
  expiryReminderLabel: string | null;
  distanceKm: number | null;
  vehicleNumber: string | null;
  problemCode: string | null;
  problemMsg: string | null;
  exportedAt: string | null;
}

function mapVoucherTypeToScenario(voucherType: string, isExport: boolean): EwayMovementScenario {
  if (isExport) return 'export';
  switch (voucherType) {
    case 'Delivery Note':
      return 'delivery_challan';
    case 'Stock Journal':
      return 'stock_transfer_godown';
    case 'Credit Note':
      return 'credit_note_goods';
    case 'Debit Note':
      return 'purchase_return';
    case 'Receipt Note':
      return 'job_work_in';
    default:
      return 'sales';
  }
}


export function listEwayCenterItems(
  db: SqliteDatabase,
  options?: { fromDate?: string; toDate?: string; asOfIso?: string; includeBelowThreshold?: boolean }
): EwayCenterRow[] {
  const asOfIso = options?.asOfIso || new Date().toISOString();
  const { rows: thRows } = loadGstThresholds(db);
  const thMap: Record<string, number> = {};
  for (const r of thRows) thMap[r.key] = r.valuePaiseOrInt;

  const settings = db.prepare('SELECT state_code, gstin FROM settings LIMIT 1').get() as any;
  const companyState = String(settings?.state_code || settings?.gstin?.slice(0, 2) || '').trim().padStart(2, '0');

  const conds = [
    'v.is_cancelled = 0',
    'COALESCE(v.is_optional, 0) = 0',
    "v.voucher_type IN ('Sales', 'Delivery Note', 'Stock Journal', 'Credit Note', 'Debit Note', 'Receipt Note', 'Purchase')"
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

  const vouchers = db
    .prepare(
      `SELECT v.*, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code
       FROM vouchers v
       LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
       WHERE ${conds.join(' AND ')}
       ORDER BY v.date DESC, v.voucher_number DESC`
    )
    .all(...sqlParams) as any[];

  const out: EwayCenterRow[] = [];

  for (const v of vouchers) {
    const pGstin = (v.party_gstin || '').trim().toUpperCase();
    const pState = (v.party_state_code || pGstin.slice(0, 2) || companyState).trim().padStart(2, '0');
    const isExport = pState === '96';
    const isInterState = Boolean(v.is_interstate) || (Boolean(companyState) && Boolean(pState) && companyState !== pState);
    const scenario = mapVoucherTypeToScenario(v.voucher_type, isExport);

    const advisor = evaluateEwayApplicability(
      {
        scenario,
        isInterState,
        fromStateCode: companyState,
        toStateCode: pState,
        consignmentValuePaise: Math.round(v.total_paise || 0),
        isCancelled: Boolean(v.is_cancelled),
        generateBelowThreshold: Boolean(options?.includeBelowThreshold)
      },
      thMap
    );

    const hasEwb = Boolean((v.eway_bill_no || '').trim());
    const rawStatus = String(v.eway_status || 'PENDING').toUpperCase();

    if (!hasEwb && rawStatus === 'PENDING' && advisor.status !== 'REQUIRED' && advisor.status !== 'BLOCKED') {
      continue;
    }

    const input = loadEwayInputFromDb(db, v.id);
    const readiness = checkEwayReadiness(input);
    const expiryEval = hasEwb
      ? evaluateEwayExpiryStatus({
          validUptoIso: v.eway_valid_upto || null,
          generatedAtIso: v.eway_bill_date || null,
          distanceKm: typeof v.distance_km === 'number' ? v.distance_km : null,
          cargoType: v.vehicle_type === 'O' ? 'odc' : 'normal',
          normalKmPerDay: thMap.EWAY_VALIDITY_NORMAL_KM_PER_DAY ?? 200,
          odcKmPerDay: thMap.EWAY_VALIDITY_ODC_KM_PER_DAY ?? 20,
          nowIso: asOfIso
        })
      : null;

    const hoursRemaining = expiryEval?.hoursRemaining ?? null;
    const effectiveValidUpto = expiryEval?.effectiveValidUptoIso || v.eway_valid_upto || null;

    let tab: EwayCenterTab = 'to_generate';
    if (rawStatus === 'PROBLEMS') {
      tab = 'problems';
    } else if (hasEwb || rawStatus === 'ACTIVE') {
      if (expiryEval?.status === 'EXPIRED') {
        tab = 'expired';
      } else if (expiryEval?.status === 'EXPIRING_SOON') {
        tab = 'expiring_soon';
      } else {
        tab = 'active';
      }
    }

    out.push({
      voucherId: v.id,
      date: v.date,
      voucherType: v.voucher_type,
      voucherNumber: v.voucher_number,
      partyLedgerId: v.party_ledger_id || null,
      partyName: v.party_name || (v.voucher_type === 'Stock Journal' ? 'Internal Stock Transfer' : 'Unknown Party'),
      partyGstin: pGstin,
      totalPaise: Math.round(v.total_paise || 0),
      thresholdPaise: advisor.thresholdPaise,
      advisorStatus: advisor.status,
      advisorReason: advisor.reason,
      tab,
      readiness,
      ewayBillNo: v.eway_bill_no || null,
      ewayBillDate: v.eway_bill_date || null,
      ewayValidUpto: effectiveValidUpto,
      hoursRemaining,
      expiryReminderLabel: expiryEval?.reminderLabel || null,
      distanceKm: typeof v.distance_km === 'number' ? v.distance_km : null,
      vehicleNumber: v.vehicle_number || null,
      problemCode: v.eway_problem_code || null,
      problemMsg: v.eway_problem_msg || null,
      exportedAt: v.eway_exported_at || null
    });
  }

  return out;
}
