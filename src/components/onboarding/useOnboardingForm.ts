import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useReportConfig } from '../../context/ReportConfigContext';
import { stripCompanyPeriodSuffix } from '../../utils/companyDisplay';
import { getDbBridge } from '../../services/dbBridge';
import type { Company } from '../../types';

export function useOnboardingForm(onComplete: () => void) {
  const { activeCompany, saveCompany, pluginSettings, updatePluginSettings } = useApp();
  const { updateSection } = useReportConfig();

  const [tradeName, setTradeName] = useState(() =>
    stripCompanyPeriodSuffix(activeCompany?.tradeName || activeCompany?.name || '')
  );
  const [entityType, setEntityType] = useState<Company['entityType']>(() => activeCompany?.entityType || 'PROPRIETORSHIP');
  const [industry, setIndustry] = useState(() => pluginSettings?.businessIndustry || 'trading');
  const [address, setAddress] = useState(() => activeCompany?.address || '');
  const [state, setState] = useState(() => activeCompany?.state || '');
  const [pinCode, setPinCode] = useState(() => activeCompany?.pinCode || '');
  const [phone, setPhone] = useState(() => activeCompany?.phone || '');
  const [email, setEmail] = useState(() => activeCompany?.email || '');

  const [gstStatus, setGstStatus] = useState<'regular' | 'composition' | 'unregistered'>(() =>
    activeCompany?.gstin?.trim() ? (pluginSettings?.gstStatus || 'regular') : (pluginSettings?.gstStatus || 'unregistered')
  );
  const [gstin, setGstin] = useState(() => activeCompany?.gstin || '');
  const [panNumber, setPanNumber] = useState(() => activeCompany?.panNumber || '');
  const [turnoverBand, setTurnoverBand] = useState<'below_1cr' | '1cr_to_10cr' | 'above_10cr'>(
    () => pluginSettings?.turnoverBand || 'below_1cr'
  );
  const [taxAuditPrevYear, setTaxAuditPrevYear] = useState<boolean>(() => Boolean(pluginSettings?.taxAuditPrevYear));
  const [tanNumber, setTanNumber] = useState(() => pluginSettings?.tanNumber || '');

  const [bankName, setBankName] = useState(() => activeCompany?.bankName || '');
  const [bankAccountNumber, setBankAccountNumber] = useState(() => activeCompany?.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(() => activeCompany?.bankIfsc || '');
  const [upiId, setUpiId] = useState(() => pluginSettings?.companyUpiId || '');

  const [statementFormat, setStatementFormat] = useState<'icai' | 'tformat'>('icai');
  const [roundOffDefault, setRoundOffDefault] = useState<'nearest' | 'none'>(
    pluginSettings?.defaultRoundOffMethod === 'none' ? 'none' : 'nearest'
  );
  const [backupDir, setBackupDir] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChooseBackupFolder = async () => {
    const bridge = getDbBridge();
    const res = await bridge?.backup?.chooseFolder?.();
    if (res?.success && res.dir) setBackupDir(res.dir);
  };

  const handleSaveAndContinue = async () => {
    setSaving(true);
    try {
      const effectiveGstin = gstStatus === 'unregistered' ? '' : gstin.trim().toUpperCase();
      if (activeCompany) {
        await saveCompany({
          ...activeCompany,
          entityType,
          tradeName: tradeName.trim() || stripCompanyPeriodSuffix(activeCompany.name),
          address: address.trim(),
          state: state.trim(),
          pinCode: pinCode.trim(),
          phone: phone.trim(),
          email: email.trim(),
          gstin: effectiveGstin,
          panNumber: panNumber.trim().toUpperCase(),
          bankName: bankName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankIfsc: bankIfsc.trim().toUpperCase()
        });
      }
      await updatePluginSettings({
        defaultRoundOffMethod: roundOffDefault,
        companyUpiId: upiId.trim() || undefined,
        gstStatus,
        turnoverBand,
        taxAuditPrevYear,
        tanNumber: tanNumber.trim().toUpperCase() || undefined,
        businessIndustry: industry,
        onboardingStatus: 'done'
      });
      updateSection('balanceSheet', { format: statementFormat });
      updateSection('pnl', { format: statementFormat });
    } finally {
      setSaving(false);
      onComplete();
    }
  };

  const handleSkip = async () => {
    await updatePluginSettings({ onboardingStatus: 'skipped' });
    onComplete();
  };

  return {
    tradeName, setTradeName,
    entityType, setEntityType,
    industry, setIndustry,
    address, setAddress,
    state, setState,
    pinCode, setPinCode,
    phone, setPhone,
    email, setEmail,
    gstStatus, setGstStatus,
    gstin, setGstin,
    panNumber, setPanNumber,
    turnoverBand, setTurnoverBand,
    taxAuditPrevYear, setTaxAuditPrevYear,
    tanNumber, setTanNumber,
    bankName, setBankName,
    bankAccountNumber, setBankAccountNumber,
    bankIfsc, setBankIfsc,
    upiId, setUpiId,
    statementFormat, setStatementFormat,
    roundOffDefault, setRoundOffDefault,
    backupDir,
    saving,
    handleChooseBackupFolder,
    handleSaveAndContinue,
    handleSkip
  };
}
