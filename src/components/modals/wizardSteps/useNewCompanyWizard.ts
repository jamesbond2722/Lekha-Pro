import { useEffect, useState } from 'react';
import { WizardData } from './WizardSteps';
import { type WizardStepMeta } from './WizardChrome';
import { useEntityRegistry } from './useEntityRegistry';
import { isEntityCreatable, firstCreatableEntity } from '../../../shared/entityReadiness';
import { financialYearFor, todayIso } from '../../../shared/financialYear';
import { getLekhaDb } from '../../../services/storage';
import { getDbBridge } from '../../../services/dbBridge';

const ALL_STEPS: WizardStepMeta[] = [
  { key: 'essentials', label: 'Company, Folder & Lock' },
  { key: 'details', label: 'Tax, People & Create' }
];

export function useNewCompanyWizard(
  isOpen: boolean,
  onClose: () => void,
  onSuccess: (newCompanyPath: string, openImporter?: boolean) => Promise<void>
) {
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
    icaiLevel: 'LEVEL_IV',
    saveFolder: '',
    enablePassword: false,
    companyUsername: 'admin',
    companyPassword: '',
    confirmPassword: '',
    passwordHint: '',
    openImporterAfterCreate: false
  });

  const entry = registryState.registry?.[formData.entityType];
  const showPeople = entry?.partnerRecords === true || formData.entityType === 'PROPRIETORSHIP';
  const steps = ALL_STEPS;
  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const currentStep = steps[safeIndex];
  const isLast = safeIndex === steps.length - 1;

  const updateData = (patch: Partial<WizardData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    setErrorMessage(null);
  };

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
    getDbBridge()
      ?.getCompanyLocations?.()
      .then((res) => {
        if (res?.success && res.defaultDir) {
          setFormData((prev) => ({ ...prev, saveFolder: prev.saveFolder || res.defaultDir }));
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const validate = (stepKey: string): string | null => {
    if (stepKey === 'essentials') {
      if (!formData.companyName.trim()) return 'Type the company name.';
      if (!formData.financialYearStart || !formData.financialYearEnd) {
        return 'Choose the financial year start and end dates.';
      }
      if (formData.financialYearEnd <= formData.financialYearStart) {
        return 'The financial year must end after it starts.';
      }
      if (formData.booksBeginningFrom > formData.financialYearEnd) {
        return 'Books cannot begin after the financial year ends.';
      }
      if (formData.enablePassword) {
        if (formData.companyUsername.trim().length < 2) {
          return 'Company username must be at least 2 characters long.';
        }
        if (formData.companyPassword.length < 4) {
          return 'Company password must be at least 4 characters long.';
        }
        if (formData.companyPassword !== formData.confirmPassword) {
          return 'Company password and confirmation do not match.';
        }
      }
    }
    if (stepKey === 'details') {
      if (formData.gstin && formData.gstin.trim().length !== 15) {
        return 'A GSTIN has exactly 15 characters. Leave it empty if not registered.';
      }
      if (entry?.partnerRecords) {
        const totalShare = formData.partners.reduce((sum, p) => sum + (Number(p.sharePercent) || 0), 0);
        if (totalShare !== 100) {
          return `The profit shares must add up to 100% (currently ${totalShare}%).`;
        }
        if (formData.partners.some((p) => !p.name.trim())) {
          return 'Every partner needs a name.';
        }
      } else if (formData.entityType === 'PROPRIETORSHIP' && !formData.proprietorName.trim()) {
        return 'Type the name of the proprietor.';
      }
    }
    return null;
  };

  const handleCreateCompany = async () => {
    const stepErr = validate('details');
    if (stepErr) {
      setShowErrors(true);
      setErrorMessage(stepErr);
      return;
    }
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
        saveFolder: formData.saveFolder || undefined,
        tradeName: formData.tradeName.trim() || undefined,
        gstin: formData.gstin.trim() || undefined,
        state: formData.state,
        stateCode: formData.stateCode,
        panNumber:
          formData.pan.trim() ||
          (formData.gstin && formData.gstin.length >= 12 ? formData.gstin.substring(2, 12) : undefined),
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
        companyUsername: formData.enablePassword ? formData.companyUsername.trim() : undefined,
        companyPassword: formData.enablePassword ? formData.companyPassword : undefined,
        passwordHint: formData.enablePassword ? formData.passwordHint.trim() || undefined : undefined,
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
      await getDbBridge()?.setCompanyPrefs?.({ onboardingStatus: 'pending' }).catch(() => {});
      window.dispatchEvent(new CustomEvent('lekhapro_refresh_session'));
      await onSuccess(res.filePath, Boolean(formData.openImporterAfterCreate));
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || String(err));
    } finally {
      setIsSubmitting(false);
    }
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
    if (isLast) void handleCreateCompany();
    else setStepIndex(safeIndex + 1);
  };

  const handleBack = () => {
    setShowErrors(false);
    setErrorMessage(null);
    if (safeIndex > 0) setStepIndex(safeIndex - 1);
    else onClose();
  };

  return {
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
  };
}
