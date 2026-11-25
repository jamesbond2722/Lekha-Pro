import React, { useState, useEffect } from 'react';
import { WizardData } from './wizardSteps/WizardSteps';
import { StepGstAndAddress } from './wizardSteps/WizardSteps';
import { StepOwnerOrPartners, StepDatesAndLevel, StepReview } from './wizardSteps/WizardStepsPart2';
import { StepIndustry } from './wizardSteps/StepIndustry';
import { StepFeatures } from './wizardSteps/WizardStepFeatures';
import { StepEntity } from './wizardSteps/WizardStepEntity';
import { WizardHeader, WizardFooter, type WizardStepMeta } from './wizardSteps/WizardChrome';
import { useEntityRegistry } from './wizardSteps/useEntityRegistry';
import { isEntityCreatable, firstCreatableEntity } from '../../shared/entityReadiness';
import { financialYearFor, todayIso } from '../../shared/financialYear';
import { getLekhaDb } from '../../services/storage';
import { useShortcut } from '../../shortcuts/useShortcut';
import { AlertCircle } from 'lucide-react';

interface NewCompanyWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCompanyPath: string) => Promise<void>;
}

const ALL_STEPS: WizardStepMeta[] = [
  { key: 'entity', label: 'Organisation' },
  { key: 'industry', label: 'Industry' },
  { key: 'basics', label: 'Name & tax' },
  { key: 'people', label: 'People' },
  { key: 'dates', label: 'Year' },
  { key: 'features', label: 'Modules' },
  { key: 'review', label: 'Create' }
];

export const NewCompanyWizard: React.FC<NewCompanyWizardProps> = ({ isOpen, onClose, onSuccess }) => {
  const registryState = useEntityRegistry();
  const [stepIndex, setStepIndex] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const openingYear = financialYearFor(todayIso());

  const [formData, setFormData] = useState<WizardData>({
    companyName: '',
    tradeName: '',
    entityType: 'PROPRIETORSHIP',
    industryKey: 'proprietor_generic',
    accountingBasis: 'accrual',
    selectedFeatures: ['gst', 'inventory'],
    businessType: 'TRADING',
    gstScheme: 'REGULAR',
    gstin: '',
    pan: '',
    tan: '',
    state: 'Maharashtra',
    stateCode: '27',
    address: '',
    phone: '',
    email: '',
    proprietorName: '',
    partners: [
      { name: 'Partner 1', pan: '', sharePercent: 60, capitalRupees: 600000, interestPercent: 10, remunerationTerms: '' },
      { name: 'Partner 2', pan: '', sharePercent: 40, capitalRupees: 400000, interestPercent: 10, remunerationTerms: '' }
    ],
    financialYearStart: openingYear.start,
    financialYearEnd: openingYear.end,
    booksBeginningFrom: openingYear.start,
    icaiLevel: 'LEVEL_IV'
  });

  const entry = registryState.registry?.[formData.entityType];
  const showPeople = entry?.partnerRecords === true || formData.entityType === 'PROPRIETORSHIP';
  const steps = ALL_STEPS.filter((step) => step.key !== 'people' || showPeople);
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[safeIndex];
  const isLast = safeIndex === steps.length - 1;

  const updateData = (patch: Partial<WizardData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setErrorMessage(null);
  };

  // Start on a type that can really be created.
  useEffect(() => {
    if (!registryState.registry) return;
    if (isEntityCreatable(registryState.registry[formData.entityType])) return;
    const first = firstCreatableEntity(registryState.grouped);
    if (first) updateData({ entityType: first.id as WizardData['entityType'] });
  }, [registryState.registry, formData.entityType]);

  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
    setShowErrors(false);
    setErrorMessage(null);
  }, [isOpen]);

  const validate = (stepKey: string): string | null => {
    if (stepKey === 'industry' && !formData.industryKey) {
      return 'Choose an industry pack to set up the chart of accounts.';
    }
    if (stepKey === 'basics') {
      if (!formData.companyName.trim()) return 'Type the company name.';
      if (formData.gstin && formData.gstin.trim().length !== 15) {
        return 'A GSTIN has exactly 15 characters. Leave it empty if the business is not registered.';
      }
    }
    if (stepKey === 'people') {
      if (entry?.partnerRecords) {
        const totalShare = formData.partners.reduce((sum, p) => sum + (Number(p.sharePercent) || 0), 0);
        if (totalShare !== 100) {
          return `The profit shares must add up to exactly 100%. They add up to ${totalShare}% now.`;
        }
        if (formData.partners.some((p) => !p.name.trim())) {
          return 'Every partner needs a name.';
        }
      } else if (!formData.proprietorName.trim()) {
        return 'Type the name of the proprietor.';
      }
    }
    if (stepKey === 'dates') {
      if (!formData.financialYearStart || !formData.financialYearEnd) {
        return 'Choose the financial year start and end dates.';
      }
      if (formData.financialYearEnd <= formData.financialYearStart) {
        return 'The financial year must end after it starts.';
      }
      if (formData.booksBeginningFrom > formData.financialYearEnd) {
        return 'Books cannot begin after the financial year ends.';
      }
    }
    return null;
  };

  const handleNext = () => {
    const problem = validate(currentStep.key);
    if (problem) {
      setShowErrors(true);
      setErrorMessage(problem);
      return;
    }
    setShowErrors(false);
    setErrorMessage(null);
    if (isLast) {
      void handleCreateCompany();
    } else {
      setStepIndex(safeIndex + 1);
    }
  };

  const handleBack = () => {
    setShowErrors(false);
    setErrorMessage(null);
    if (safeIndex > 0) setStepIndex(safeIndex - 1);
    else onClose();
  };

  const handleCreateCompany = async () => {
    if (entry && !isEntityCreatable(entry)) {
      setErrorMessage(`${entry.label} is not ready yet and cannot be created.`);
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const db = getLekhaDb();
      if (!db?.createCompany) {
        throw new Error('Creating a company is only available in the desktop app.');
      }

      const res = await db.createCompany({
        companyName: formData.companyName.trim(),
        tradeName: formData.tradeName.trim() || undefined,
        gstin: formData.gstin.trim() || undefined,
        state: formData.state,
        stateCode: formData.stateCode,
        panNumber:
          formData.pan.trim() ||
          (formData.gstin && formData.gstin.length >= 12
            ? formData.gstin.substring(2, 12)
            : undefined),
        address: formData.address.trim() || undefined,
        phone: formData.phone.trim() || undefined,
        email: formData.email.trim() || undefined,
        financialYearStart: formData.financialYearStart,
        financialYearEnd: formData.financialYearEnd,
        booksBeginningFrom: formData.booksBeginningFrom,
        entityType: formData.entityType,
        industryKey: formData.industryKey,
        accountingBasis: formData.accountingBasis,
        customFeatures: formData.selectedFeatures,
        businessType: formData.businessType,
        icaiLevel: formData.icaiLevel,
        gstScheme: formData.gstScheme,
        proprietorName: formData.proprietorName.trim(),
        partners: entry?.partnerRecords
          ? formData.partners.map((p) => ({
              name: p.name.trim(),
              pan: p.pan.trim() || undefined,
              profitShareBp: Math.round(p.sharePercent * 100),
              interestRateBp: Math.round(p.interestPercent * 100),
              agreedCapitalPaise: Math.round(p.capitalRupees * 100),
              remunerationTerms: p.remunerationTerms.trim() || undefined
            }))
          : undefined
      });

      if (!res?.success) {
        throw new Error(res?.error || 'The company could not be created.');
      }

      await onSuccess(res.filePath);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isOpen,
    handlers: {
      dialog_dismiss: () => handleBack(),
      dialog_confirm: () => (isLast ? void handleCreateCompany() : handleNext())
    }
  });

  if (!isOpen) return null;

  const renderStep = () => {
    switch (currentStep.key) {
      case 'entity':
        return (
          <StepEntity
            data={formData}
            updateData={updateData}
            grouped={registryState.grouped}
            loading={registryState.loading}
            error={registryState.error}
            onRetry={() => void registryState.reload()}
          />
        );
      case 'industry':
        return <StepIndustry data={formData} updateData={updateData} />;
      case 'basics':
        return <StepGstAndAddress data={formData} updateData={updateData} showErrors={showErrors} />;
      case 'people':
        return <StepOwnerOrPartners data={formData} updateData={updateData} showErrors={showErrors} />;
      case 'dates':
        return <StepDatesAndLevel data={formData} updateData={updateData} showErrors={showErrors} />;
      case 'features':
        return <StepFeatures data={formData} updateData={updateData} />;
      default:
        return (
          <StepReview
            data={formData}
            updateData={updateData}
            partnerRecords={entry?.partnerRecords === true}
          />
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      data-modal-root="true"
      onKeyDown={(e) => {
        // Enter moves to the next step; Ctrl+Enter is handled centrally.
        if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.shiftKey) return;
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'SELECT') {
          e.preventDefault();
          handleNext();
        }
      }}
    >
      <div className="bg-surface border border-line rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col text-fg">
        <WizardHeader stepIndex={safeIndex} steps={steps} onClose={onClose} />

        <div className="p-5 overflow-y-auto max-h-[60vh] space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="border border-danger text-danger px-3 py-2 rounded text-xs flex items-start space-x-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          {renderStep()}
        </div>

        <WizardFooter
          isFirst={safeIndex === 0}
          isLast={isLast}
          isSubmitting={isSubmitting}
          onBack={handleBack}
          onNext={handleNext}
        />
      </div>
    </div>
  );
};
