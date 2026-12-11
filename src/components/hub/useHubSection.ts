import { useCallback, useEffect, useState } from 'react';
import { getDbBridge } from '../../services/dbBridge';

/** Settings key (stored in the company database, never in the browser). */
export const hubSectionKey = (hubId: string): string => `hub.lastSection.${hubId}`;

/**
 * Remembers the last section chosen in a hub, in the app settings table.
 * remembered: undefined while loading, null when nothing is stored.
 */
export function useRememberedSection(hubId: string) {
  const [remembered, setRemembered] = useState<string | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const db = getDbBridge();
    if (!db?.getAppSettings) {
      setRemembered(null);
      return undefined;
    }
    const key = hubSectionKey(hubId);
    db.getAppSettings()
      .then((res: any) => {
        if (!alive) return;
        const raw = res?.data?.[key] ?? res?.[key];
        setRemembered(typeof raw === 'string' && raw ? raw : null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setRemembered(null);
        setError(e instanceof Error ? e.message : 'Could not read the last section.');
      });
    return () => {
      alive = false;
    };
  }, [hubId]);

  const save = useCallback(
    (sectionId: string) => {
      const db = getDbBridge();
      if (!db?.setAppSetting) return;
      Promise.resolve(db.setAppSetting(hubSectionKey(hubId), sectionId))
        .then((res: any) => {
          if (res && res.success === false) setError(res.error || 'Could not remember this section.');
        })
        .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not remember this section.'));
    },
    [hubId]
  );

  return { remembered, save, error };
}
