import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDbBridge } from '../services/dbBridge';
import {
  AllReportF12Config,
  DEFAULT_REPORT_F12_CONFIG,
  mergeReportF12Config
} from '../shared/reportF12Config';

export type ReportConfigSection = keyof AllReportF12Config;

interface ReportConfigContextValue {
  config: AllReportF12Config;
  activeF12Section: ReportConfigSection | null;
  openF12: (section: ReportConfigSection) => void;
  closeF12: () => void;
  updateSection: <K extends ReportConfigSection>(
    section: K,
    patch: Partial<AllReportF12Config[K]>
  ) => void;
  resetSection: (section: ReportConfigSection) => void;
}

const ReportConfigContext = createContext<ReportConfigContextValue | null>(null);

export const ReportConfigProvider: React.FC<{ companyKey?: string; children: React.ReactNode }> = ({
  companyKey,
  children
}) => {
  const [config, setConfig] = useState<AllReportF12Config>(DEFAULT_REPORT_F12_CONFIG);
  const [activeF12Section, setActiveF12Section] = useState<ReportConfigSection | null>(null);
  const storageKey = companyKey ? `report_f12_config_${companyKey}` : 'report_f12_config';
  const prevStorageKeyRef = React.useRef(storageKey);

  useEffect(() => {
    let mounted = true;
    const db = getDbBridge();
    if (prevStorageKeyRef.current !== storageKey) {
      prevStorageKeyRef.current = storageKey;
      setConfig(DEFAULT_REPORT_F12_CONFIG);
    }
    if (!db?.getAppSettings) return;
    db.getAppSettings()
      .then((res: any) => {
        if (!mounted || !res?.success || !res.data) return;
        const raw = res.data[storageKey] || (!companyKey ? res.data.report_f12_config : null);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        setConfig(mergeReportF12Config(parsed));
      })
      .catch(() => {
        // Keep defaults if settings haven't been customized yet.
      });
    return () => {
      mounted = false;
    };
  }, [storageKey, companyKey]);

  const persist = useCallback(
    (next: AllReportF12Config) => {
      const db = getDbBridge();
      if (db?.setAppSetting) {
        db.setAppSetting(storageKey, JSON.stringify(next)).catch(() => {});
      }
    },
    [storageKey]
  );

  const updateSection = useCallback(
    <K extends ReportConfigSection>(section: K, patch: Partial<AllReportF12Config[K]>) => {
      setConfig((prev) => {
        const next: AllReportF12Config = {
          ...prev,
          [section]: { ...prev[section], ...patch }
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const resetSection = useCallback(
    (section: ReportConfigSection) => {
      setConfig((prev) => {
        const next: AllReportF12Config = {
          ...prev,
          [section]: { ...DEFAULT_REPORT_F12_CONFIG[section] }
        };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const openF12 = useCallback((section: ReportConfigSection) => setActiveF12Section(section), []);
  const closeF12 = useCallback(() => setActiveF12Section(null), []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ section?: ReportConfigSection }>).detail;
      if (detail?.section) setActiveF12Section(detail.section);
    };
    window.addEventListener('lekhapro_open_report_f12', handler);
    return () => window.removeEventListener('lekhapro_open_report_f12', handler);
  }, []);

  return (
    <ReportConfigContext.Provider
      value={{ config, activeF12Section, openF12, closeF12, updateSection, resetSection }}
    >
      {children}
    </ReportConfigContext.Provider>
  );
};

export function useReportConfig(): ReportConfigContextValue {
  const ctx = useContext(ReportConfigContext);
  if (ctx) return ctx;
  return {
    config: DEFAULT_REPORT_F12_CONFIG,
    activeF12Section: null,
    openF12: () => {},
    closeF12: () => {},
    updateSection: () => {},
    resetSection: () => {}
  };
}
