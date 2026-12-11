import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoachmarkEngine } from './CoachmarkEngine';
import { FIRST_RUN_TOUR, filterTourStepsForCompany } from '../../content/tourRegistry';
import {
  evaluateDailySpotlight,
  recordSpotlightAccepted,
  recordSpotlightDismissal,
  type SpotlightState,
} from '../../services/dailySpotlightEngine';
import { getTodayIsoString } from '../../utils/formatters';
import { getDbBridge } from '../../services/dbBridge';

const TOUR_KEY = 'lekhapro_tour_state_v1';
const SPOTLIGHT_KEY = 'lekhapro_spotlight_state_v1';

export const GuidanceOverlayHost: React.FC<{ anyModalOpen: boolean; isVoucherDirty: boolean }> = ({
  anyModalOpen,
  isVoucherDirty,
}) => {
  const { activeCompany, setActiveView, openTab } = useApp();
  const [tourOpen, setTourOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [spotlightState, setSpotlightState] = useState<SpotlightState>({
    firstLaunchDate: getTodayIsoString(),
    lastSpotlightDate: null,
    seenTipIds: [],
    consecutiveDismissals: 0,
    tipsEnabled: true,
  });
  const [spotlightDismissedNow, setSpotlightDismissedNow] = useState(false);

  const steps = useMemo(
    () =>
      filterTourStepsForCompany(
        FIRST_RUN_TOUR.steps,
        { enabledFeatures: new Set(['gst', 'inventory', 'audit_trail', 'fixed_assets']) },
      ),
    [activeCompany?.entityType],
  );

  useEffect(() => {
    const onStartTour = () => {
      setStepIdx(0);
      setTourOpen(true);
    };
    window.addEventListener('lekhapro_start_tour', onStartTour);
    return () => window.removeEventListener('lekhapro_start_tour', onStartTour);
  }, []);

  useEffect(() => {
    const db = getDbBridge();
    if (!db?.getAppSettings) return;
    void db.getAppSettings().then((res: any) => {
      const raw = res?.data?.[SPOTLIGHT_KEY] ?? res?.[SPOTLIGHT_KEY];
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as Partial<SpotlightState>;
        setSpotlightState((prev) => ({ ...prev, ...parsed }));
      } catch { /* keep defaults */ }
    });
  }, []);

  const persistSpotlight = (next: SpotlightState) => {
    setSpotlightState(next);
    const db = getDbBridge();
    void db?.setAppSetting?.(SPOTLIGHT_KEY, JSON.stringify(next));
  };

  const todayIso = getTodayIsoString();
  const card = useMemo(() => {
    if (spotlightDismissedNow) return null;
    return evaluateDailySpotlight({
      todayIso,
      state: spotlightState,
      enabledFeatures: new Set(['gst', 'inventory', 'audit_trail', 'fixed_assets']),
      isTourOpen: tourOpen,
      isModalOpen: anyModalOpen,
      isLockScreen: false,
      isVoucherDirty,
      daysSinceLastBackup: 0,
    });
  }, [spotlightDismissedNow, todayIso, spotlightState, tourOpen, anyModalOpen, isVoucherDirty]);

  const activeStep = tourOpen && steps[stepIdx]
    ? {
        id: steps[stepIdx].id,
        anchorId: steps[stepIdx].anchorId,
        title: steps[stepIdx].title,
        body: steps[stepIdx].body,
        shortcutBadges: steps[stepIdx].shortcutIds,
        stepIndex: stepIdx,
        totalSteps: steps.length,
      }
    : null;

  return (
    <>
      <CoachmarkEngine
        isOpen={tourOpen}
        step={activeStep}
        onNext={() => {
          if (stepIdx + 1 >= steps.length) {
            setTourOpen(false);
            void getDbBridge()?.setAppSetting?.(TOUR_KEY, JSON.stringify({ status: 'completed' }));
          } else {
            setStepIdx((i) => i + 1);
          }
        }}
        onBack={() => setStepIdx((i) => Math.max(0, i - 1))}
        onSkip={() => {
          setTourOpen(false);
          void getDbBridge()?.setAppSetting?.(TOUR_KEY, JSON.stringify({ status: 'skipped', lastStepIdx: stepIdx }));
        }}
      />

      {card && (
        <aside
          role="region"
          aria-label="Daily feature tip"
          className="print:hidden fixed bottom-12 right-4 z-40 w-80 rounded-lg border border-accent/40 bg-surface shadow-floating p-3.5 text-xs space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-accent">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Did you know?</span>
            </div>
            <button
              type="button"
              aria-label="Close daily tip"
              onClick={() => {
                setSpotlightDismissedNow(true);
                persistSpotlight(recordSpotlightDismissal(spotlightState, todayIso));
              }}
              className="text-fg-muted hover:text-fg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="font-semibold text-fg">{card.title}</div>
          <p className="text-fg-secondary leading-relaxed">{card.body}</p>
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                setSpotlightDismissedNow(true);
                persistSpotlight(recordSpotlightAccepted(spotlightState, todayIso, card.tipId));
                if (card.targetView === 'helpCenter') {
                  window.dispatchEvent(new CustomEvent('lekhapro_open_help_center'));
                } else if (openTab) {
                  openTab(card.targetView as any, card.title);
                } else {
                  setActiveView(card.targetView as any);
                }
              }}
              className="px-2.5 py-1 rounded-md bg-accent text-accent-fg font-semibold hover:opacity-90"
            >
              Show me
            </button>
            {card.offerDisableAfterDismiss && (
              <button
                type="button"
                onClick={() => {
                  setSpotlightDismissedNow(true);
                  persistSpotlight({ ...spotlightState, tipsEnabled: false, lastSpotlightDate: todayIso });
                }}
                className="text-fg-muted hover:text-fg underline"
              >
                Don&apos;t show tips
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
};
