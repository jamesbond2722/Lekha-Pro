/**
 * LekhaPro: Phase 8B — SQLite-Backed Report Change View Preference Hook
 * Remembers period granularity and voucher-type filter per report in SQLite app_settings
 * (never localStorage). Pattern mirrors Phase 2 `useHubSection.ts`.
 * Rule: Strictly <= 300 lines.
 */

import { useCallback, useEffect, useState } from 'react';
import { getDbBridge } from '../../services/dbBridge';
import type { PeriodGranularity } from '../../../electron/engine/reports/periodBucketDates';

export interface ReportChangeViewState {
  granularity: PeriodGranularity;
  voucherType: string; // '' means All Items
}

const VALID_GRANULARITIES = new Set<PeriodGranularity>([
  'daily',
  'weekly',
  'fortnightly',
  'monthly',
  'quarterly',
  'half_yearly',
  'yearly'
]);

export const reportChangeViewKey = (reportKey: string): string => `report.changeView.${reportKey}`;

export function parseStoredChangeView(raw: unknown, fallback: ReportChangeViewState): ReportChangeViewState {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    const gran = VALID_GRANULARITIES.has(parsed?.granularity) ? (parsed.granularity as PeriodGranularity) : fallback.granularity;
    const vType = typeof parsed?.voucherType === 'string' ? parsed.voucherType : fallback.voucherType;
    return { granularity: gran, voucherType: vType };
  } catch {
    return fallback;
  }
}

export function useReportChangeView(
  reportKey: string,
  defaults: ReportChangeViewState = { granularity: 'monthly', voucherType: '' }
) {
  const [state, setState] = useState<ReportChangeViewState>(defaults);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const db = getDbBridge();
    if (!db?.getAppSettings) {
      setLoaded(true);
      return undefined;
    }
    const key = reportChangeViewKey(reportKey);
    db.getAppSettings()
      .then((res: any) => {
        if (!alive) return;
        const raw = res?.data?.[key] ?? res?.[key];
        setState(parseStoredChangeView(raw, defaults));
        setLoaded(true);
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [reportKey]);

  const update = useCallback(
    (patch: Partial<ReportChangeViewState>) => {
      setState((prev) => {
        const next: ReportChangeViewState = { ...prev, ...patch };
        const db = getDbBridge();
        if (db?.setAppSetting) {
          void Promise.resolve(db.setAppSetting(reportChangeViewKey(reportKey), JSON.stringify(next))).catch(() => {});
        }
        return next;
      });
    },
    [reportKey]
  );

  return { state, loaded, update };
}
