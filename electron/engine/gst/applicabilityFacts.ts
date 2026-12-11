import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import {
  DEFAULT_GST_THRESHOLDS,
  resolveApplicability,
  type GstApplicabilityResult,
  type GstCompanyProfileInput,
  type GstDataFacts,
  type GstFilingFrequency,
  type GstRegistrationType,
  type EinvoiceExemptCategory,
  type GstThresholdMap,
} from '../../../src/shared/gstApplicability';

export interface ThresholdRow {
  key: string;
  valuePaiseOrInt: number;
  valueKind: 'paise' | 'days' | 'int';
  effectiveFrom: string;
  effectiveTo: string | null;
  note: string;
  sourceRef: string | null;
}

export interface ApplicabilityCheckError {
  code: string;
  userMessage: string;
  detail: string;
}

export function loadGstThresholds(db: SqliteDatabase): {
  map: GstThresholdMap;
  rows: ThresholdRow[];
  errors: ApplicabilityCheckError[];
} {
  const map: GstThresholdMap = { ...DEFAULT_GST_THRESHOLDS };
  const rows: ThresholdRow[] = [];
  const errors: ApplicabilityCheckError[] = [];
  try {
    const dbRows = db.prepare('SELECT * FROM gst_thresholds ORDER BY key ASC').all() as any[];
    for (const r of dbRows) {
      const key = String(r.key) as keyof GstThresholdMap;
      const val = Number(r.value_paise_or_int);
      if (key in map && Number.isFinite(val)) {
        map[key] = val;
      }
      rows.push({
        key: String(r.key),
        valuePaiseOrInt: val,
        valueKind: (r.value_kind || 'paise') as ThresholdRow['valueKind'],
        effectiveFrom: String(r.effective_from || '2017-07-01'),
        effectiveTo: r.effective_to ? String(r.effective_to) : null,
        note: String(r.note || ''),
        sourceRef: r.source_ref ? String(r.source_ref) : null,
      });
    }
  } catch (err) {
    errors.push({
      code: 'GST_THRESHOLDS_LOAD_FAILED',
      userMessage: 'Could not read custom GST limits; default statutory limits are shown.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
  return { map, rows, errors };
}

export function saveGstThreshold(
  db: SqliteDatabase,
  input: { key: string; valuePaiseOrInt: number; effectiveFrom?: string; note?: string; sourceRef?: string; context?: any }
): { ok: boolean } {
  return withAudit<{ ok: boolean }>({
    db,
    entityType: 'gst_threshold',
    entityId: input.key,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT * FROM gst_thresholds WHERE key = ?').get(input.key),
    operation: () => {
      db.prepare(`
        UPDATE gst_thresholds
        SET value_paise_or_int = ?,
            effective_from = COALESCE(?, effective_from),
            note = COALESCE(?, note),
            source_ref = COALESCE(?, source_ref)
        WHERE key = ?
      `).run(
        Math.round(input.valuePaiseOrInt),
        input.effectiveFrom ?? null,
        input.note ?? null,
        input.sourceRef ?? null,
        input.key
      );
      return { ok: true };
    },
    loadAfter: () => db.prepare('SELECT * FROM gst_thresholds WHERE key = ?').get(input.key),
    context: input.context
  });
}

export function gatherDataFacts(
  db: SqliteDatabase,
  onDate: string,
  unpaidDaysWindow = 180
): { facts: GstDataFacts; errors: ApplicabilityCheckError[] } {
  let hasExemptOrNilSales = false;
  let hasCapitalGoodsPurchases = false;
  let hasUnpaidPurchasesOverWindow = false;
  let hasRcmPurchases = false;
  let hasExportOrSezParties = false;
  const errors: ApplicabilityCheckError[] = [];

  const runProbe = (code: string, userMessage: string, fn: () => boolean): boolean => {
    try {
      return fn();
    } catch (err) {
      errors.push({
        code,
        userMessage,
        detail: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  };

  hasExemptOrNilSales = runProbe(
    'GST_FACT_EXEMPT_SALES_FAILED',
    'Could not verify exempt/nil-rated sales for Rule 42.',
    () => Boolean(db.prepare(`
      SELECT 1 FROM voucher_gst_lines vgl
      JOIN vouchers v ON v.id = vgl.voucher_id
      WHERE v.voucher_type IN ('Sales', 'Credit Note') AND v.is_cancelled = 0
        AND (vgl.supply_type IN ('EXEMPT', 'NIL', 'NON_GST') OR vgl.rate_bp = 0)
      LIMIT 1
    `).get())
  );

  hasCapitalGoodsPurchases = runProbe(
    'GST_FACT_CAPGOODS_FAILED',
    'Could not verify capital goods purchases for Rule 43.',
    () => Boolean(db.prepare(`SELECT 1 FROM voucher_gst_lines WHERE itc_class = 'capital_goods' LIMIT 1`).get())
  );

  hasRcmPurchases = runProbe(
    'GST_FACT_RCM_FAILED',
    'Could not verify reverse-charge (RCM) purchases.',
    () => Boolean(db.prepare(`SELECT 1 FROM vouchers WHERE is_rcm = 1 AND is_cancelled = 0 LIMIT 1`).get())
  );

  hasExportOrSezParties = runProbe(
    'GST_FACT_EXPORT_PARTIES_FAILED',
    'Could not check export/SEZ party ledgers.',
    () => Boolean(db.prepare(`SELECT 1 FROM ledgers WHERE state_code IN ('96', '97') AND COALESCE(is_active, 1) = 1 LIMIT 1`).get())
  );

  hasUnpaidPurchasesOverWindow = runProbe(
    'GST_FACT_UNPAID_FAILED',
    'Could not check overdue unpaid purchase bills for Rule 37.',
    () => {
      const cutoffDt = new Date(`${onDate.slice(0, 10)}T00:00:00Z`);
      cutoffDt.setUTCDate(cutoffDt.getUTCDate() - unpaidDaysWindow);
      const cutoffIso = cutoffDt.toISOString().slice(0, 10);
      return Boolean(db.prepare(`
        SELECT 1 FROM vouchers
        WHERE voucher_type = 'Purchase' AND is_cancelled = 0 AND is_optional = 0 AND date <= ?
        LIMIT 1
      `).get(cutoffIso));
    }
  );

  return {
    facts: {
      hasExemptOrNilSales,
      hasCapitalGoodsPurchases,
      hasUnpaidPurchasesOverWindow,
      hasRcmPurchases,
      hasExportOrSezParties,
    },
    errors,
  };
}

export function evaluateCompanyGstApplicability(db: SqliteDatabase, onDate: string): {
  profile: GstCompanyProfileInput;
  facts: GstDataFacts;
  thresholds: ThresholdRow[];
  result: GstApplicabilityResult;
  errors: ApplicabilityCheckError[];
} {
  const errors: ApplicabilityCheckError[] = [];
  const settings = db.prepare('SELECT company_name, gstin FROM settings LIMIT 1').get() as any;
  let reg: any = null;
  try {
    reg = db.prepare('SELECT * FROM company_gst_registrations ORDER BY is_default DESC, created_at ASC LIMIT 1').get();
  } catch (err) {
    errors.push({
      code: 'GST_REG_LOAD_FAILED',
      userMessage: 'Could not read company GST registration profile.',
      detail: err instanceof Error ? err.message : String(err),
    });
  }

  const gstin = reg?.gstin || settings?.gstin || '';
  const profile: GstCompanyProfileInput = {
    gstin,
    registrationType: (reg?.registration_type || (reg?.composition_scheme ? 'composition' : gstin ? 'regular' : 'unregistered')) as GstRegistrationType,
    filingFrequency: (reg?.filing_frequency || (reg?.qrmp_scheme ? 'quarterly_qrmp' : 'monthly')) as GstFilingFrequency,
    aggregateTurnoverPaise: Number(reg?.aggregate_turnover_paise || 0),
    hasExports: Boolean(reg?.has_exports),
    hasSezSupplies: Boolean(reg?.has_sez_supplies),
    dealsInExemptOrNil: Boolean(reg?.deals_in_exempt_or_nil),
    makesRcmPurchases: Boolean(reg?.makes_rcm_purchases),
    isEcommerceOperator: Boolean(reg?.is_ecommerce_operator),
    exemptCategory: (reg?.exempt_category || (reg?.registration_type === 'sez_unit' ? 'sez_unit' : 'none')) as EinvoiceExemptCategory,
    eInvoiceOverride: reg?.e_invoice_override === null || reg?.e_invoice_override === undefined ? null : Boolean(reg?.e_invoice_override),
  };

  const thRes = loadGstThresholds(db);
  const factRes = gatherDataFacts(db, onDate, thRes.map.RULE_37_UNPAID_DAYS);
  const result = resolveApplicability(profile, factRes.facts, onDate, thRes.map);
  return {
    profile,
    facts: factRes.facts,
    thresholds: thRes.rows,
    result,
    errors: [...errors, ...thRes.errors, ...factRes.errors],
  };
}
