import React, { useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { TopBar } from './TopBar';
import { TabBar } from './TabBar';
import { SidebarNav } from './SidebarNav';
import { WorkspaceFooter } from './WorkspaceFooter';
import { GatewayViewRouter } from './GatewayViewRouter';
import { KeyboardManager } from '../common/KeyboardManager';
import { CalculatorBar } from '../common/CalculatorBar';
import { OnboardingGateModal } from '../onboarding/OnboardingGateModal';
import { FloatingVoiceBarModal } from '../voice/FloatingVoiceBarModal';
import { loadAppearanceSettings } from '../../services/appSettingsService';
import { useOptionalAuth } from '../../context/AuthContext';
import { CompanyModal } from '../modals/CompanyModal';
import { SwitchCompanyLoginModal } from '../modals/SwitchCompanyLoginModal';
import { ExitConfirmModal } from '../modals/ExitConfirmModal';
import { GatewayGlobalModals } from './GatewayGlobalModals';
import { WelcomeScreen } from '../onboarding/WelcomeScreen';
import { BackendError } from '../common/BackendError';
import { ToastContainer } from '../ui/ToastContainer';
import { HelpCenterView } from '../help/HelpCenterView';
import { GuidanceOverlayHost } from '../guide/GuidanceOverlayHost';
import { ModalShell } from '../common/ModalShell';
import { confirmImmediateAppClose, registerWorkspaceCloseHandler } from '../../utils/appCloseBridge';

export const GatewayLayout: React.FC = () => {
  const [isQuickVoiceOpen, setIsQuickVoiceOpen] = React.useState(false);
  const [isHelpCenterOpen, setIsHelpCenterOpen] = React.useState(false);
  useEffect(() => {
    const onOpenHelp = () => setIsHelpCenterOpen(true);
    window.addEventListener('lekhapro_open_help_center', onOpenHelp);
    return () => window.removeEventListener('lekhapro_open_help_center', onOpenHelp);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setIsQuickVoiceOpen((v) => !v);
      }
    };
    // eslint-disable-next-line no-restricted-syntax
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const {
    activeCompany,
    activeView,
    setActiveView,
    loading,
    backendError,
    refreshData,
    pluginSettings,
    masterModalCallback,
    closeMasterModal,
    isLockDateModalOpen,
    setIsLockDateModalOpen,
    isAppearanceModalOpen,
    setIsAppearanceModalOpen,
    isGlossaryModalOpen,
    setIsGlossaryModalOpen,
    isExitConfirmOpen,
    setIsExitConfirmOpen,
    isCalculatorOpen,
    setIsCalculatorOpen,
    lastCalcTargetInput,
    voucherDraft,
    pendingCompanyAuth,
    switchAuthBusy,
    submitCompanyAuth,
    cancelCompanyAuth,
  } = useApp();
  const optionalAuth = useOptionalAuth();
  const isDashboardHome = (pluginSettings?.homeLayoutMode || 'gateway') === 'dashboard';

  const handleCompanyAuthSubmit = async (username: string, password: string) => {
    const ok = await submitCompanyAuth?.(username, password);
    if (ok) await optionalAuth?.refresh?.();
  };

  const handleQuitApp = () => {
    confirmImmediateAppClose();
  };

  useEffect(() => {
    return registerWorkspaceCloseHandler(() => setIsExitConfirmOpen(true));
  }, [setIsExitConfirmOpen]);

  useEffect(() => {
    loadAppearanceSettings().catch(() => {
      // Defaults already applied in main.tsx before first paint.
    });
  }, []);

  useEffect(() => {
    if (!activeCompany?.id) return;
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [activeCompany?.id]);

  if (backendError) {
    return <BackendError errorMessage={backendError} onRetry={refreshData} />;
  }

  if (loading) {
    return (
      <div className="h-screen w-screen bg-app flex flex-col items-center justify-center text-fg font-mono space-y-3">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        <div className="text-sm font-semibold tracking-wide text-accent">
          Loading LekhaPro Offline Database...
        </div>
      </div>
    );
  }

  if (!activeCompany) {
    return (
      <div className="h-screen w-screen bg-app overflow-auto">
        <WelcomeScreen />
        <CompanyModal />
        <SwitchCompanyLoginModal
          pending={pendingCompanyAuth || null}
          busy={switchAuthBusy}
          onSubmit={handleCompanyAuthSubmit}
          onCancel={() => cancelCompanyAuth?.()}
        />
        <ExitConfirmModal
          isOpen={isExitConfirmOpen}
          onStay={() => setIsExitConfirmOpen(false)}
          onQuit={handleQuitApp}
        />
      </div>
    );
  }

  return (
    <div data-workspace-shell="true" className="h-screen w-screen flex flex-col bg-app text-fg overflow-hidden font-sans">
      <KeyboardManager />
      <TopBar />
      <TabBar />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        {isDashboardHome && <SidebarNav />}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-app text-fg">
          <GatewayViewRouter
            activeView={activeView}
            isDashboardHome={isDashboardHome}
            onResetToHome={() => setActiveView('dashboard')}
          />
        </main>
      </div>

      <CalculatorBar
        isOpen={Boolean(isCalculatorOpen)}
        lastFocusedInput={lastCalcTargetInput || null}
        onClose={() => setIsCalculatorOpen?.(false)}
      />
      <WorkspaceFooter />
      <ToastContainer />
      <GuidanceOverlayHost
        anyModalOpen={Boolean(isHelpCenterOpen || isLockDateModalOpen || isAppearanceModalOpen || isGlossaryModalOpen || isExitConfirmOpen || pendingCompanyAuth)}
        isVoucherDirty={Boolean(voucherDraft?.draft?.isDirty)}
      />
      <ModalShell isOpen={isHelpCenterOpen} onDismiss={() => setIsHelpCenterOpen(false)} ariaLabel="LekhaPro Help Center" maxWidthClass="max-w-5xl">
        <div className="h-[80vh]">
          <HelpCenterView activeScreenId={activeView} onClose={() => setIsHelpCenterOpen(false)} onStartTour={() => { setIsHelpCenterOpen(false); window.dispatchEvent(new CustomEvent('lekhapro_start_tour')); }} />
        </div>
      </ModalShell>

      <FloatingVoiceBarModal isOpen={isQuickVoiceOpen} onClose={() => setIsQuickVoiceOpen(false)} />
      <GatewayGlobalModals
        masterModalCallback={masterModalCallback}
        closeMasterModal={closeMasterModal}
        pendingCompanyAuth={pendingCompanyAuth}
        switchAuthBusy={switchAuthBusy}
        onCompanyAuthSubmit={handleCompanyAuthSubmit}
        onCancelCompanyAuth={() => cancelCompanyAuth?.()}
        isLockDateModalOpen={isLockDateModalOpen}
        setIsLockDateModalOpen={setIsLockDateModalOpen}
        isAppearanceModalOpen={isAppearanceModalOpen}
        setIsAppearanceModalOpen={setIsAppearanceModalOpen}
        isGlossaryModalOpen={isGlossaryModalOpen}
        setIsGlossaryModalOpen={setIsGlossaryModalOpen}
        isExitConfirmOpen={isExitConfirmOpen}
        setIsExitConfirmOpen={setIsExitConfirmOpen}
        hasUnsavedDraft={voucherDraft?.draft?.isDirty}
        onQuitApp={handleQuitApp}
      />
      <OnboardingGateModal
        anyModalOpen={Boolean(
          isLockDateModalOpen ||
            isAppearanceModalOpen ||
            isGlossaryModalOpen ||
            isExitConfirmOpen ||
            pendingCompanyAuth
        )}
      />
    </div>
  );
};
