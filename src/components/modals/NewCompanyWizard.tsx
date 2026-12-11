import React from 'react';
import { AlertCircle } from 'lucide-react';
import { WizardHeader, WizardFooter } from './wizardSteps/WizardChrome';
import { WizardStepEssentials } from './wizardSteps/WizardStepEssentials';
import { WizardStepDetails } from './wizardSteps/WizardStepDetails';
import { useNewCompanyWizard } from './wizardSteps/useNewCompanyWizard';
import { ModalShell } from '../common/ModalShell';

interface NewCompanyWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCompanyPath: string, openImporter?: boolean) => Promise<void>;
  onSwitchToImport?: () => void;
}

export const NewCompanyWizard: React.FC<NewCompanyWizardProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToImport
}) => {
  const {
    registryState,
    steps,
    safeIndex,
    currentStep,
    isLast,
    showPeople,
    showErrors,
    isSubmitting,
    errorMessage,
    formData,
    entry,
    updateData,
    handleNext,
    handleBack,
    handleCreateCompany
  } = useNewCompanyWizard(isOpen, onClose, onSuccess);

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={handleBack}
      onConfirm={() => (isLast ? void handleCreateCompany() : handleNext())}
      ariaLabel="Create New Company"
      maxWidthClass="max-w-2xl"
      header={<WizardHeader stepIndex={safeIndex} steps={steps} onClose={onClose} />}
      footer={
        <WizardFooter
          isFirst={safeIndex === 0}
          isLast={isLast}
          isSubmitting={isSubmitting}
          onBack={handleBack}
          onNext={handleNext}
        />
      }
    >
      <div
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.shiftKey) return;
          const tag = (e.target as HTMLElement)?.tagName;
          if (tag === 'INPUT' || tag === 'SELECT') {
            e.preventDefault();
            handleNext();
          }
        }}
        className="p-5 space-y-4"
      >
        {errorMessage && (
          <div
            role="alert"
            className="border border-danger text-danger px-3 py-2 rounded text-xs flex items-start space-x-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {currentStep.key === 'essentials' ? (
          <WizardStepEssentials
            data={formData}
            updateData={updateData}
            grouped={registryState.grouped}
            loading={registryState.loading}
            error={registryState.error}
            onRetry={() => void registryState.reload()}
            showErrors={showErrors}
            onSwitchToImport={onSwitchToImport}
          />
        ) : (
          <WizardStepDetails
            data={formData}
            updateData={updateData}
            showPeople={showPeople}
            partnerRecords={entry?.partnerRecords === true}
            showErrors={showErrors}
          />
        )}
      </div>
    </ModalShell>
  );
};
