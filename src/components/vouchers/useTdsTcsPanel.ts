import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { taxService } from '../../services/taxService';
import { getDbBridge } from '../../services/dbBridge';
import { generateId } from '../../utils/formatters';
import { listActiveTdsTcsSections } from '../../shared/tdsTcsCatalog';
import { checkTdsTcsApplicability } from '../../shared/tdsTcsApplicability';
import type { TdsCalculationResult } from '../../../electron/engine/tax/types';
import type { VoucherFormReturn } from './useVoucherForm';

const TCS_CHARGE_ID_PREFIX = 'tcs_';

export function useTdsTcsPanel(form: VoucherFormReturn) {
  const { activeCompany, pluginSettings, vouchers = [], refreshData } = useApp();
  const {
    activeType,
    ledgers = [],
    entries = [],
    setEntries,
    stockEntries = [],
    partyLedgerId,
    voucherDate,
    charges = [],
    setCharges,
    tdsDeduction,
    setTdsDeduction
  } = form;

  const isTdsVoucher = activeType === 'Purchase' || activeType === 'Journal' || activeType === 'Payment';
  const isTcsVoucher = activeType === 'Sales';
  const kind = isTcsVoucher ? 'TCS' : 'TDS';

  const availableSections = useMemo(
    () => listActiveTdsTcsSections(kind, voucherDate),
    [kind, voucherDate]
  );

  const [expanded, setExpanded] = useState(Boolean(tdsDeduction));
  const [sectionCode, setSectionCode] = useState<string>(() =>
    tdsDeduction?.sectionCode || (isTcsVoucher ? '' : availableSections[0]?.def.code || '194C')
  );
  const [calcResult, setCalcResult] = useState<TdsCalculationResult | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);

  useEffect(() => {
    const ok = sectionCode === '' ? isTcsVoucher : availableSections.some((s) => s.def.code === sectionCode);
    if (!ok) {
      setSectionCode(isTcsVoucher ? '' : availableSections[0]?.def.code || '');
      setCalcResult(null);
      setTdsDeduction(undefined);
    }
  }, [kind, voucherDate, isTcsVoucher, availableSections, sectionCode, setTdsDeduction]);

  const crPartyEntry = entries.find((e) => e.type === 'Cr' && e.amountPaise > 0 && !ledgers.find((l) => l.id === e.ledgerId)?.isBankOrCash);
  const drPartyEntry = entries.find((e) => e.type === 'Dr' && e.amountPaise > 0 && !ledgers.find((l) => l.id === e.ledgerId)?.isBankOrCash);
  const targetPartyId = partyLedgerId || crPartyEntry?.ledgerId || drPartyEntry?.ledgerId || '';

  const basePaise =
    stockEntries.length > 0
      ? stockEntries.reduce((s, se) => s + (se.amountPaise || 0), 0)
      : entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + (e.amountPaise || 0), 0);

  const targetPartyLedger = ledgers.find((l) => l.id === targetPartyId);
  const partyYtdPaise = useMemo(
    () =>
      targetPartyId
        ? vouchers
            .filter((v) => !v.isCancelled && !v.isOptional && v.partyLedgerId === targetPartyId && v.voucherType === activeType)
            .reduce((s, v) => s + (v.subtotalPaise || v.totalAmountPaise || 0), 0)
        : 0,
    [targetPartyId, vouchers, activeType]
  );

  const panValid = Boolean(targetPartyLedger?.pan && targetPartyLedger.pan.trim().length === 10 && targetPartyLedger.panStatus === 'valid');

  const applicability = useMemo(
    () =>
      sectionCode
        ? checkTdsTcsApplicability({
            sectionCode,
            voucherDate,
            billAmountPaise: basePaise,
            partyYtdPaise,
            deducteeType: targetPartyLedger?.deducteeType,
            panValid,
            deductorEntityType: activeCompany?.entityType,
            deductorTurnoverBand: pluginSettings?.turnoverBand,
            taxAuditPrevYear: pluginSettings?.taxAuditPrevYear
          })
        : { applicable: false, taxableBasePaise: 0, rateBp: 0, reasonCode: 'NOT_IN_FORCE' as const, messageKey: 'none', message: '' },
    [sectionCode, voucherDate, basePaise, partyYtdPaise, targetPartyLedger?.deducteeType, panValid, activeCompany?.entityType, pluginSettings?.turnoverBand, pluginSettings?.taxAuditPrevYear]
  );

  const handleCalculate = async () => {
    setCalcError(null);
    if (!sectionCode) { setCalcError('Select a TDS/TCS section first.'); return; }
    if (!targetPartyId) { setCalcError('Select a party / deductee ledger first.'); return; }
    if (basePaise <= 0) { setCalcError('Enter positive bill or expense amount first.'); return; }
    try {
      const res = await taxService.calculateTaxAtSource({ partyId: targetPartyId, sectionCode, invoiceAmountPaise: basePaise, date: voucherDate });
      setCalcResult(res);
    } catch (err: any) {
      setCalcError(err?.message || `Could not calculate ${kind}.`);
    }
  };

  const handleApply = async () => {
    if (!calcResult || calcResult.tdsPaise <= 0) return;
    setTdsDeduction({
      partyId: targetPartyId,
      sectionCode: calcResult.sectionCode,
      basePaise: calcResult.basePaise,
      rateBp: calcResult.rateBp,
      tdsPaise: calcResult.tdsPaise,
      certNo: calcResult.lowerDeductionCertNo
    });

    if (isTcsVoucher) {
      let tcsLedger = ledgers.find((l) => /tcs.*payable/i.test(l.name));
      if (!tcsLedger) {
        const res = await getDbBridge()?.ensureTcsPayableLedger?.();
        if (res?.success && res.ledgerId) {
          await refreshData?.();
          tcsLedger = { id: res.ledgerId, name: 'TCS Payable' } as any;
        }
      }
      if (tcsLedger && setCharges) {
        const filtered = charges.filter((c) => !c.id.startsWith(TCS_CHARGE_ID_PREFIX));
        setCharges([
          ...filtered,
          { id: `${TCS_CHARGE_ID_PREFIX}${generateId('c')}`, ledgerId: tcsLedger.id, ledgerName: tcsLedger.name, amountPaise: calcResult.tdsPaise }
        ]);
      }
      return;
    }

    if (stockEntries.length === 0 || activeType !== 'Purchase') {
      const tdsLedger =
        ledgers.find((l) => /tds.*payable/i.test(l.name)) ||
        ledgers.find((l) => l.name.toLowerCase().includes('tds')) ||
        ledgers.find((l) => l.isTaxLedger);
      const crIdx = entries.findIndex((e) => e.type === 'Cr' && e.amountPaise > calcResult.tdsPaise);
      if (tdsLedger && crIdx >= 0) {
        const nextEntries = entries.map((e, i) => (i === crIdx ? { ...e, amountPaise: e.amountPaise - calcResult.tdsPaise } : e));
        nextEntries.push({
          id: generateId('ve'),
          ledgerId: tdsLedger.id,
          ledgerName: tdsLedger.name,
          type: 'Cr',
          amountPaise: calcResult.tdsPaise,
          narration: `TDS u/s ${calcResult.sectionCode}`
        });
        setEntries(nextEntries);
      }
    }
  };

  const handleClear = () => {
    setTdsDeduction(undefined);
    setCalcResult(null);
    if (isTcsVoucher && setCharges) {
      setCharges(charges.filter((c) => !c.id.startsWith(TCS_CHARGE_ID_PREFIX)));
    }
  };

  return {
    isVisible: isTdsVoucher || isTcsVoucher,
    isTcsVoucher,
    kind,
    voucherDate,
    availableSections,
    expanded,
    setExpanded,
    sectionCode,
    setSectionCode,
    basePaise,
    targetPartyId,
    applicability,
    calcResult,
    calcError,
    tdsDeduction,
    handleCalculate,
    handleApply,
    handleClear
  };
}
