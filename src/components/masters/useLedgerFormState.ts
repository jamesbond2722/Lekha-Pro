import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, INDIAN_STATES } from '../../types';
import { generateId, rupeesToPaise } from '../../utils/formatters';
import { getStatementLineDisplay } from '../../utils/statementLines';
import { getLekhaDb } from '../../services/storage';
import { validateGstinAndStateMatch, validateIndianPinCode } from '../../shared/pinCodeValidator';

export function useLedgerFormState(
  ledgerToEdit?: Ledger | null,
  onSuccess?: (createdId: string, createdName: string, type: 'ledger') => void
) {
  const { activeCompany, groups, saveLedger } = useApp();

  const [ledgerName, setLedgerName] = useState(ledgerToEdit?.name || '');
  const [localName, setLocalName] = useState(ledgerToEdit?.localName || '');
  const [alias, setAlias] = useState(ledgerToEdit?.alias || '');
  const [groupId, setGroupId] = useState(ledgerToEdit?.groupId || groups[0]?.id || 'grp_sundry_debtors');
  const [opBalRupees, setOpBalRupees] = useState(ledgerToEdit?.openingBalancePaise ? (ledgerToEdit.openingBalancePaise / 100).toString() : '');
  const [opBalType, setOpBalType] = useState<'Dr' | 'Cr'>(ledgerToEdit?.openingBalanceType || 'Dr');
  const [gstin, setGstin] = useState(ledgerToEdit?.gstin || '');
  const [state, setState] = useState(ledgerToEdit?.state || activeCompany?.state || 'Maharashtra');
  const [stateCode, setStateCode] = useState(ledgerToEdit?.stateCode || activeCompany?.stateCode || '27');
  const [city, setCity] = useState(ledgerToEdit?.city || '');
  const [pinCode, setPinCode] = useState(ledgerToEdit?.pinCode || '');
  const [address, setAddress] = useState(ledgerToEdit?.address || '');
  const [phone, setPhone] = useState(ledgerToEdit?.phone || '');
  const [email, setEmail] = useState(ledgerToEdit?.email || '');

  const [creditPeriodDays, setCreditPeriodDays] = useState(ledgerToEdit?.creditPeriodDays ? ledgerToEdit.creditPeriodDays.toString() : '0');
  const [creditLimitRupees, setCreditLimitRupees] = useState(ledgerToEdit?.creditLimitPaise ? (ledgerToEdit.creditLimitPaise / 100).toString() : '0');
  const [bankAccountNo, setBankAccountNo] = useState(ledgerToEdit?.bankAccountNo || '');
  const [bankIfsc, setBankIfsc] = useState(ledgerToEdit?.bankIfsc || '');
  const [bankName, setBankName] = useState(ledgerToEdit?.bankName || '');
  const [bankBranch, setBankBranch] = useState(ledgerToEdit?.bankBranch || '');

  const [msmeStatus, setMsmeStatus] = useState<'NONE' | 'MICRO' | 'SMALL' | 'MEDIUM'>(ledgerToEdit?.msmeStatus || 'NONE');
  const [maturity, setMaturity] = useState<'CURRENT' | 'NON_CURRENT' | 'NA'>(ledgerToEdit?.maturity || 'NA');
  const [partnerRole, setPartnerRole] = useState<'NONE' | 'CAPITAL' | 'CURRENT' | 'DRAWINGS' | 'INTEREST' | 'REMUNERATION' | 'LOAN'>(ledgerToEdit?.partnerRole || 'NONE');

  const [hasVouchers, setHasVouchers] = useState(false);
  const [confirmWithVouchers, setConfirmWithVouchers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ledgerToEdit?.id) {
      const checkVouchers = async () => {
        try {
          const db = getLekhaDb();
          if (db) {
            const count = await db.query('ledger:getVoucherCount', { id: ledgerToEdit.id });
            if (count > 0) setHasVouchers(true);
          }
        } catch {}
      };
      checkVouchers();
    }
  }, [ledgerToEdit]);

  const selectedGroup = groups.find((g) => g.id === groupId);
  let effectiveLine = selectedGroup?.fsLineCode || (selectedGroup as any)?.fs_line_code || null;
  if ((selectedGroup?.name === 'Sundry Creditors' || effectiveLine === 'BS.L.C.TP.OTH') && msmeStatus !== 'NONE') {
    effectiveLine = 'BS.L.C.TP.MSME';
  }
  const lineDisplay = getStatementLineDisplay(effectiveLine);

  const handleStateChange = (selectedStateName: string) => {
    setState(selectedStateName);
    const found = INDIAN_STATES.find((s) => s.name === selectedStateName);
    if (found) setStateCode(found.code);
  };

  const handleGstinChange = (val: string) => {
    const clean = val.toUpperCase().trim();
    setGstin(clean);
    if (clean.length >= 2) {
      const code = clean.substring(0, 2);
      const found = INDIAN_STATES.find((s) => s.code === code);
      if (found) {
        setState(found.name);
        setStateCode(found.code);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!ledgerName.trim()) {
      setError('Please enter a ledger name');
      return;
    }
    if (!effectiveLine && selectedGroup?.name !== 'Suspense A/c') {
      setError('Cannot save ledger without a valid financial statement line mapping.');
      return;
    }

    const gstCheck = validateGstinAndStateMatch(gstin, stateCode);
    if (!gstCheck.valid) {
      setError(gstCheck.error || 'Invalid GSTIN format or State mismatch.');
      return;
    }
    if (pinCode.trim()) {
      const pinCheck = validateIndianPinCode(pinCode, stateCode);
      if (!pinCheck.valid) {
        setError(pinCheck.error || 'Invalid 6-digit PIN code.');
        return;
      }
    }

    const newOpeningPaise = rupeesToPaise(opBalRupees || 0);
    const isOpeningChanged =
      ledgerToEdit &&
      (newOpeningPaise !== ledgerToEdit.openingBalancePaise || opBalType !== ledgerToEdit.openingBalanceType);
    if (hasVouchers && isOpeningChanged && !confirmWithVouchers) {
      setError('This ledger has posted vouchers. Check the confirmation checkbox below to alter opening balance.');
      return;
    }

    const ledgerData: Ledger = {
      id: ledgerToEdit?.id || generateId('led'),
      companyId: activeCompany?.id || '',
      name: ledgerName.trim(),
      localName: localName.trim() || undefined,
      alias: alias.trim() || undefined,
      groupId,
      groupName: selectedGroup?.name || 'General',
      openingBalancePaise: newOpeningPaise,
      openingBalanceType: opBalType,
      gstin: gstin.trim() || undefined,
      state,
      stateCode,
      city: city.trim() || undefined,
      pinCode: pinCode.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      creditPeriodDays: parseInt(creditPeriodDays || '0', 10),
      creditLimitPaise: rupeesToPaise(creditLimitRupees || 0),
      bankAccountNo: bankAccountNo.trim() || undefined,
      bankIfsc: bankIfsc.trim().toUpperCase() || undefined,
      bankName: bankName.trim() || undefined,
      bankBranch: bankBranch.trim() || undefined,
      msmeStatus,
      maturity,
      partnerRole
    } as any;

    try {
      await saveLedger(ledgerData);
      if (onSuccess) {
        onSuccess(ledgerData.id, ledgerData.name, 'ledger');
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  return {
    groups,
    ledgerName,
    setLedgerName,
    localName,
    setLocalName,
    alias,
    setAlias,
    groupId,
    setGroupId,
    opBalRupees,
    setOpBalRupees,
    opBalType,
    setOpBalType,
    gstin,
    handleGstinChange,
    state,
    handleStateChange,
    city,
    setCity,
    pinCode,
    setPinCode,
    address,
    setAddress,
    phone,
    setPhone,
    email,
    setEmail,
    creditPeriodDays,
    setCreditPeriodDays,
    creditLimitRupees,
    setCreditLimitRupees,
    bankAccountNo,
    setBankAccountNo,
    bankIfsc,
    setBankIfsc,
    bankName,
    setBankName,
    bankBranch,
    setBankBranch,
    msmeStatus,
    setMsmeStatus,
    selectedGroup,
    effectiveLine,
    lineDisplay,
    hasVouchers,
    confirmWithVouchers,
    setConfirmWithVouchers,
    error,
    handleSubmit
  };
}
