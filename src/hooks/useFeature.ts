import { useState, useEffect } from 'react';
import { fetchFeatureFlags } from '../services/featureService';

/**
 * React hook to check whether a given feature flag is active in current company.
 */
export function useFeature(key: string): boolean {
  const [enabled, setEnabled] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    const load = () => {
      fetchFeatureFlags().then((flags) => {
        if (mounted) {
          setEnabled(flags[key]?.enabled ?? false);
        }
      });
    };
    load();
    window.addEventListener('lekhapro_features_changed', load);
    return () => {
      mounted = false;
      window.removeEventListener('lekhapro_features_changed', load);
    };
  }, [key]);

  return enabled;
}
