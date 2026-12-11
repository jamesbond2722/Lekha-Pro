import React from 'react';
import { InlineMasterModal } from '../masters/InlineMasterModal';
import { GoToModal } from '../modals/GoToModal';
import { DateModal } from '../modals/DateModal';
import { PeriodModal } from '../modals/PeriodModal';
import { ShortcutsModal } from '../modals/ShortcutsModal';
import { CompanyModal } from '../modals/CompanyModal';
import { SwitchCompanyLoginModal } from '../modals/SwitchCompanyLoginModal';
import { LockDateModal } from '../modals/LockDateModal';
import { AppearanceModal } from '../modals/AppearanceModal';
import { GlossaryModal } from '../modals/GlossaryModal';
import { ExitConfirmModal } from '../modals/ExitConfirmModal';
import { ReportF12Modal } from '../reports/ReportF12Modal';
import { TaxInvoicePrint } from '../print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../print/ThermalReceiptPrint';
import { CustomExportModal } from '../common/CustomExportModal';
import type { PendingCompanyAuthState } from '../../context/useCompanySwitching';

interface GatewayGlobalModalsProps {
  masterModalCallback?: ((id: string, name: string, type: any) => void) | null;
  closeMasterModal: () => void;
  pendingCompanyAuth?: PendingCompanyAuthState | null;
  switchAuthBusy?: boolean;
  onCompanyAuthSubmit: (u: string, p: string) => Promise<void>;
  onCancelCompanyAuth: () => void;
  isLockDateModalOpen: boolean;
  setIsLockDateModalOpen: (v: boolean) => void;
  isAppearanceModalOpen: boolean;
  setIsAppearanceModalOpen: (v: boolean) => void;
  isGlossaryModalOpen: boolean;
  setIsGlossaryModalOpen: (v: boolean) => void;
  isExitConfirmOpen: boolean;
  setIsExitConfirmOpen: (v: boolean) => void;
  hasUnsavedDraft?: boolean;
  onQuitApp: () => void;
}

export const GatewayGlobalModals: React.FC<GatewayGlobalModalsProps> = ({
  masterModalCallback,
  closeMasterModal,
  pendingCompanyAuth,
  switchAuthBusy,
  onCompanyAuthSubmit,
  onCancelCompanyAuth,
  isLockDateModalOpen,
  setIsLockDateModalOpen,
  isAppearanceModalOpen,
  setIsAppearanceModalOpen,
  isGlossaryModalOpen,
  setIsGlossaryModalOpen,
  isExitConfirmOpen,
  setIsExitConfirmOpen,
  hasUnsavedDraft,
  onQuitApp
}) => (
  <>
    <InlineMasterModal
      onSuccess={(id, name, type) => {
        if (masterModalCallback) masterModalCallback(id, name, type);
        closeMasterModal();
      }}
    />
    <GoToModal />
    <DateModal />
    <PeriodModal />
    <ShortcutsModal />
    <CompanyModal />
    <SwitchCompanyLoginModal
      pending={pendingCompanyAuth || null}
      busy={switchAuthBusy}
      onSubmit={onCompanyAuthSubmit}
      onCancel={onCancelCompanyAuth}
    />
    <LockDateModal isOpen={isLockDateModalOpen} onClose={() => setIsLockDateModalOpen(false)} />
    <AppearanceModal isOpen={isAppearanceModalOpen} onClose={() => setIsAppearanceModalOpen(false)} />
    <GlossaryModal isOpen={isGlossaryModalOpen} onClose={() => setIsGlossaryModalOpen(false)} />
    <ExitConfirmModal
      isOpen={isExitConfirmOpen}
      hasUnsavedDraft={hasUnsavedDraft}
      onStay={() => setIsExitConfirmOpen(false)}
      onQuit={onQuitApp}
    />
    <TaxInvoicePrint />
    <ThermalReceiptPrint />
    <ReportF12Modal />
    <CustomExportModal />
  </>
);
