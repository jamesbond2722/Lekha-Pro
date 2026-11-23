import React, { useState, useEffect } from 'react';
import { 
  WizardData, 
  StepEntity, 
  StepGstAndAddress 
} from './wizardSteps/WizardSteps';
import { 
  StepOwnerOrPartners, 
  StepDatesAndLevel, 
  StepReview 
} from './wizardSteps/WizardStepsPart2';
import { StepIndustry } from './wizardSteps/WizardStepIndustry';
import { StepFeatures } from './wizardSteps/WizardStepFeatures';
import { Building2, X, ChevronRight, ChevronLeft, CheckCircle2 } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';
import { useShortcut } from '../../shortcuts/useShortcut';

interface NewCompanyWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCompanyPath: string) => Promise<void>;
}

export const NewCompanyWizard: React.FC<NewCompanyWizardProps> = ({ isOpen, onClose, onSuccess }) => {
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    financialYearStart: '2024-04-01',
    financialYearEnd: '2025-03-31',
    booksBeginningFrom: '2024-04-01',
    icaiLevel: 'LEVEL_IV'
  });

  const updateData = (patch: Partial<WizardData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setErrorMessage(null);
  };

  const validateCurrentStep = (): boolean => {
    if (step === 2 && !formData.industryKey) {
      setErrorMessage('Please select an industry manifest to configure your chart of accounts.');
      return false;
    }
    if (step === 3 && !formData.companyName.trim()) {
      setErrorMessage('Company Name is required.');
      return false;
    }
    if (step === 4) {
      if (formData.entityType === 'PROPRIETORSHIP') {
        if (!formData.proprietorName.trim()) {
          setErrorMessage("Proprietor's name is required.");
          return false;
        }
      } else if (formData.entityType === 'PARTNERSHIP' || formData.entityType === 'LLP') {
        const totalShare = formData.partners.reduce((sum, p) => sum + (Number(p.sharePercent) || 0), 0);
        if (totalShare !== 100) {
          setErrorMessage(`Total profit sharing must equal exactly 100% (currently ${totalShare}%).`);
          return false;
        }
        for (const p of formData.partners) {
          if (!p.name.trim()) {
            setErrorMessage('All partners must have a valid name.');
            return false;
          }
        }
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < 7) {
      setStep((s) => s + 1);
      setErrorMessage(null);
    } else {
      handleCreateCompany();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((s) => s - 1);
      setErrorMessage(null);
    } else {
      onClose();
    }
  };

  const handleCreateCompany = async () => {
    if (!validateCurrentStep()) return;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const db = getLekhaDb();
      if (!db || !db.createCompany) {
        throw new Error('Database createCompany IPC handler is not available.');
      }

      const res = await db.createCompany({
        companyName: formData.companyName.trim(),
        tradeName: formData.tradeName.trim() || undefined,
        gstin: formData.gstin.trim() || undefined,
        state: formData.state,
        stateCode: formData.stateCode,
        panNumber: formData.pan.trim() || (formData.gstin && formData.gstin.length >= 12 ? formData.gstin.substring(2, 12) : undefined),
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
        partners: formData.partners.map((p) => ({
          name: p.name.trim(),
          pan: p.pan.trim() || undefined,
          profitShareBp: Math.round(p.sharePercent * 100),
          interestRateBp: Math.round(p.interestPercent * 100),
          agreedCapitalPaise: Math.round(p.capitalRupees * 100),
          remunerationTerms: p.remunerationTerms.trim() || undefined
        }))
      });

      if (!res?.success) {
        throw new Error(res?.error || 'Failed to create company database.');
      }

      await onSuccess(res.filePath);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setErrorMessage(null);
  }, [isOpen]);

  // Dialog keys are registered centrally: Esc steps back, Ctrl+Enter creates.
  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isOpen,
    handlers: {
      dialog_dismiss: () => handleBack(),
      dialog_confirm: () => {
        if (step === 7) {
          handleCreateCompany();
        } else {
          handleNext();
        }
      }
    }
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" data-modal-root="true">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col text-slate-100">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-5 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              New Company Setup Wizard (Step {step} of 7)
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Progress */}
        <div className="bg-[#0B1A2C] px-5 py-2 border-b border-[#1C3E60] flex items-center justify-between text-xs font-mono">
          {[1, 2, 3, 4, 5, 6, 7].map((s) => (
            <div
              key={s}
              className={`flex items-center space-x-1 ${
                s === step ? 'text-[#F7B500] font-bold' : s < step ? 'text-emerald-400 font-semibold' : 'text-slate-500'
              }`}
            >
              <span className={`w-4 h-4 rounded-full flex items-center justify-center text-xs ${
                s === step ? 'bg-[#F7B500] text-black font-bold' : s < step ? 'bg-emerald-600 text-white' : 'bg-slate-800'
              }`}>
                {s}
              </span>
              <span className="hidden sm:inline">
                {s === 1 ? 'Entity' : s === 2 ? 'Industry' : s === 3 ? 'Tax' : s === 4 ? 'Owner' : s === 5 ? 'Dates' : s === 6 ? 'Modules' : 'Create'}
              </span>
            </div>
          ))}
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto max-h-[60vh] space-y-4">
          {errorMessage && (
            <div className="bg-rose-950/80 border border-rose-700 text-rose-200 px-3 py-2 rounded text-xs font-mono">
              {errorMessage}
            </div>
          )}

          {step === 1 && <StepEntity data={formData} updateData={updateData} />}
          {step === 2 && <StepIndustry data={formData} updateData={updateData} />}
          {step === 3 && <StepGstAndAddress data={formData} updateData={updateData} />}
          {step === 4 && <StepOwnerOrPartners data={formData} updateData={updateData} />}
          {step === 5 && <StepDatesAndLevel data={formData} updateData={updateData} />}
          {step === 6 && <StepFeatures data={formData} updateData={updateData} />}
          {step === 7 && <StepReview data={formData} updateData={updateData} />}
        </div>

        {/* Footer Navigation */}
        <div className="bg-[#142C48] px-5 py-3 border-t border-[#2C4F76] flex items-center justify-between">
          <button
            type="button"
            onClick={handleBack}
            className="flex items-center space-x-1 px-4 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{step === 1 ? 'Cancel (Esc)' : 'Back (Esc)'}</span>
          </button>

          <div className="flex items-center space-x-2">
            {step < 7 ? (
              <button
                type="button"
                onClick={handleNext}
                className="flex items-center space-x-1.5 px-5 py-1.5 rounded bg-[#1B3A5B] hover:bg-[#254F7C] text-amber-300 border border-[#F7B500] text-xs font-bold shadow-md"
              >
                <span>Next (Enter)</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCreateCompany}
                className="flex items-center space-x-1.5 px-6 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold shadow-lg"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSubmitting ? 'Seeding Company...' : 'Create Company (Ctrl+Enter)'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
