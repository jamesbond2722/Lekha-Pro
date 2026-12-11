/**
 * LekhaPro: Phase 7B-2 — E-Way Bill IST Expiry Maths & Dashboard Reminder Engine
 * Implements CGST Rule 138(10) validity calculation in Indian Standard Time (UTC+05:30):
 *  - Normal cargo: 1 day per 200 km (or part thereof), expiring at 23:59:59 IST.
 *  - ODC / multimodal ship cargo: 1 day per 20 km (or part thereof), expiring at 23:59:59 IST.
 * Rule: Strictly <= 300 lines. Zero timezone drift across UTC / local midnight.
 */

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export type EwayExpiryState = 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED' | 'UNKNOWN';

export interface EwayExpiryEvaluation {
  status: EwayExpiryState;
  hoursRemaining: number | null;
  effectiveValidUptoIso: string | null;
  reminderLabel: string;
}

/** Parses an ISO timestamp or YYYY-MM-DD date string into epoch ms anchored to IST when date-only. */
export function parseIstTimestampMs(raw?: string | null, dateOnlyEndOfDay = false): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const suffix = dateOnlyEndOfDay ? 'T23:59:59+05:30' : 'T00:00:00+05:30';
    const ms = new Date(`${s}${suffix}`).getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(s);
  const ms = new Date(hasZone ? s : `${s}+05:30`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Computes Rule 138(10) validity end timestamp (`YYYY-MM-DDT23:59:59+05:30`) in IST.
 * The day of generation is Day 0; validity expires at midnight (23:59:59 IST) after `validDays`.
 */
export function computeEwayValidityUptoIst(params: {
  generatedAtIso: string;
  distanceKm: number;
  cargoType?: 'normal' | 'odc';
  normalKmPerDay?: number;
  odcKmPerDay?: number;
}): string | null {
  const genMs = parseIstTimestampMs(params.generatedAtIso, false);
  const dist = Math.round(Number(params.distanceKm || 0));
  if (genMs === null || dist <= 0) return null;

  const kmPerDay =
    params.cargoType === 'odc'
      ? Math.max(1, Math.round(params.odcKmPerDay || 20))
      : Math.max(1, Math.round(params.normalKmPerDay || 200));

  const validDays = Math.max(1, Math.ceil(dist / kmPerDay));

  // Shift generation time to IST calendar date, then add `validDays` calendar days
  const istDate = new Date(genMs + IST_OFFSET_MS);
  const istStartOfGenDayUtcMs = Date.UTC(
    istDate.getUTCFullYear(),
    istDate.getUTCMonth(),
    istDate.getUTCDate()
  );
  const expiryCalendar = new Date(istStartOfGenDayUtcMs + validDays * DAY_MS);
  const yyyy = expiryCalendar.getUTCFullYear();
  const mm = String(expiryCalendar.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(expiryCalendar.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T23:59:59+05:30`;
}

export function evaluateEwayExpiryStatus(params: {
  validUptoIso?: string | null;
  generatedAtIso?: string | null;
  distanceKm?: number | null;
  cargoType?: 'normal' | 'odc';
  normalKmPerDay?: number;
  odcKmPerDay?: number;
  nowIso?: string;
  expiringSoonHours?: number;
}): EwayExpiryEvaluation {
  const soonWindow = Math.max(1, Math.round(params.expiringSoonHours ?? 24));
  let effectiveIso = (params.validUptoIso || '').trim() || null;

  if (!effectiveIso && params.generatedAtIso && params.distanceKm && params.distanceKm > 0) {
    effectiveIso = computeEwayValidityUptoIst({
      generatedAtIso: params.generatedAtIso,
      distanceKm: params.distanceKm,
      cargoType: params.cargoType,
      normalKmPerDay: params.normalKmPerDay,
      odcKmPerDay: params.odcKmPerDay
    });
  }

  if (!effectiveIso) {
    return { status: 'UNKNOWN', hoursRemaining: null, effectiveValidUptoIso: null, reminderLabel: 'Validity not set' };
  }

  const expiryMs = parseIstTimestampMs(effectiveIso, true);
  const nowMs = parseIstTimestampMs(params.nowIso || new Date().toISOString(), false);
  if (expiryMs === null || nowMs === null) {
    return { status: 'UNKNOWN', hoursRemaining: null, effectiveValidUptoIso: effectiveIso, reminderLabel: 'Validity invalid' };
  }

  const diffMs = expiryMs - nowMs;
  if (diffMs <= 0) {
    const agoHrs = Math.max(1, Math.floor(Math.abs(diffMs) / HOUR_MS));
    return {
      status: 'EXPIRED',
      hoursRemaining: -agoHrs,
      effectiveValidUptoIso: effectiveIso,
      reminderLabel: `Expired ${agoHrs} hour${agoHrs === 1 ? '' : 's'} ago`
    };
  }

  const hrsLeft = Math.floor(diffMs / HOUR_MS);
  if (hrsLeft <= soonWindow) {
    return {
      status: 'EXPIRING_SOON',
      hoursRemaining: hrsLeft,
      effectiveValidUptoIso: effectiveIso,
      reminderLabel: hrsLeft === 0 ? 'Expiring in < 1 hour' : `Expiring in ${hrsLeft} hour${hrsLeft === 1 ? '' : 's'}`
    };
  }

  return {
    status: 'ACTIVE',
    hoursRemaining: hrsLeft,
    effectiveValidUptoIso: effectiveIso,
    reminderLabel: `Valid (${hrsLeft} hours left)`
  };
}

export interface DashboardEwayAlertItem {
  voucherId: string;
  voucherNumber: string;
  partyName: string;
  ewayBillNo: string;
  status: 'EXPIRING_SOON' | 'EXPIRED';
  reminderLabel: string;
  hoursRemaining: number;
}

export interface DashboardEwaySummary {
  widgetState: 'none' | 'soon' | 'expired';
  activeCount: number;
  expiringSoonCount: number;
  expiredCount: number;
  urgentItems: DashboardEwayAlertItem[];
}

export function summarizeDashboardEwayAlerts(
  vouchers: Array<{
    id: string;
    voucherNumber: string;
    partyName?: string;
    ewayBillNo?: string;
    ewayBillDate?: string;
    ewayValidUpto?: string;
    distanceKm?: number;
    vehicleType?: string;
    isCancelled?: boolean;
  }>,
  nowIso?: string
): DashboardEwaySummary {
  let activeCount = 0;
  let expiringSoonCount = 0;
  let expiredCount = 0;
  const urgentItems: DashboardEwayAlertItem[] = [];

  for (const v of vouchers || []) {
    if (v.isCancelled) continue;
    const ewbNo = String(v.ewayBillNo || '').trim();
    if (!ewbNo) continue;

    const evalRes = evaluateEwayExpiryStatus({
      validUptoIso: v.ewayValidUpto || null,
      generatedAtIso: v.ewayBillDate || null,
      distanceKm: v.distanceKm || null,
      cargoType: v.vehicleType === 'O' ? 'odc' : 'normal',
      nowIso
    });

    if (evalRes.status === 'EXPIRED') {
      expiredCount++;
      urgentItems.push({
        voucherId: v.id,
        voucherNumber: v.voucherNumber,
        partyName: v.partyName || 'Party',
        ewayBillNo: ewbNo,
        status: 'EXPIRED',
        reminderLabel: evalRes.reminderLabel,
        hoursRemaining: evalRes.hoursRemaining ?? -1
      });
    } else if (evalRes.status === 'EXPIRING_SOON') {
      expiringSoonCount++;
      urgentItems.push({
        voucherId: v.id,
        voucherNumber: v.voucherNumber,
        partyName: v.partyName || 'Party',
        ewayBillNo: ewbNo,
        status: 'EXPIRING_SOON',
        reminderLabel: evalRes.reminderLabel,
        hoursRemaining: evalRes.hoursRemaining ?? 0
      });
    } else {
      activeCount++;
    }
  }

  urgentItems.sort((a, b) => a.hoursRemaining - b.hoursRemaining);
  const widgetState: 'none' | 'soon' | 'expired' =
    expiredCount > 0 ? 'expired' : expiringSoonCount > 0 ? 'soon' : 'none';

  return { widgetState, activeCount, expiringSoonCount, expiredCount, urgentItems };
}
