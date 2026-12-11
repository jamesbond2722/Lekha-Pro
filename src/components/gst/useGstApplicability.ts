import { useCallback, useEffect, useState } from 'react';
import { runDbQuery } from '../../services/dbBridge';
import {
  DEFAULT_GST_THRESHOLDS,
  resolveApplicability,
  type GstApplicabilityResult,
  type GstCompanyProfileInput,
  type GstDataFacts,
} from '../../shared/gstApplicability';
import type { ThresholdRow } from '../../../electron/engine/gst/applicabilityFacts';

export interface ApplicabilityPayload {
  profile: GstCompanyProfileInput;
  facts: GstDataFacts;
  thresholds: ThresholdRow[];
  result: GstApplicabilityResult;
}

const FALLBACK_FACTS: GstDataFacts = {
  hasExemptOrNilSales: false,
  hasCapitalGoodsPurchases: false,
  hasUnpaidPurchasesOverWindow: false,
  hasRcmPurchases: false,
  hasExportOrSezParties: false,
};

export function useGstApplicability(companyGstin?: string | null, onDate = '2026-12-10') {
  const [data, setData] = useState<ApplicabilityPayload>(() => {
    const profile: GstCompanyProfileInput = {
      gstin: companyGstin || '',
      registrationType: companyGstin ? 'regular' : 'unregistered',
      filingFrequency: 'monthly',
      aggregateTurnoverPaise: 0,
    };
    return {
      profile,
      facts: FALLBACK_FACTS,
      thresholds: [],
      result: resolveApplicability(profile, FALLBACK_FACTS, onDate, DEFAULT_GST_THRESHOLDS),
    };
  });
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await runDbQuery<ApplicabilityPayload>('gst:applicability', { onDate });
      if (res?.result) setData(res);
    } catch (err) {
      console.warn('[useGstApplicability] Falling back to local GSTIN profile:', err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [onDate]);

  useEffect(() => {
    void refresh();
  }, [refresh, companyGstin]);

  return { ...data, loading, refresh };
}
