import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TdsRegisterSection, TdsRecord } from './TdsRegisterSection';
import { Form26QAnd16ASection } from './Form26QAnd16ASection';
import { TaxPlanningToolsSection } from './TaxPlanningToolsSection';
import { TaxHowItWorksStrip } from './TaxHowItWorksStrip';
import { taxService, type SectionMapRecord } from '../../services/taxService';
import { DUAL_TAX_SECTIONS, resolveActMode, type TaxActPreference } from '../../shared/incomeTaxActMap';
import { ArrowLeft, Award, Calculator, FileSpreadsheet, ReceiptText } from 'lucide-react';
import { handleHorizontalTabKeyDown } from '../../utils/tabKeyboardNav';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TaxDepreciationResult, TdsChallanRecord } from '../../../electron/engine/tax/types';
import type { TdsDeductionRegisterRow } from '../../../electron/engine/tax/tdsCalculationEngine';

function quarterFromDate(isoDate: string): string {
  const month = Number((isoDate || '').slice(5, 7)) || 4;
  if (month >= 4 && month <= 6) return 'Q1';
  if (month >= 7 && month <= 9) return 'Q2';
  if (month >= 10 && month <= 12) return 'Q3';
  return 'Q4';
}

const FALLBACK_SECTION_MAP: SectionMapRecord[] = DUAL_TAX_SECTIONS.map((s) => ({
  id: `map_${s.key.toLowerCase()}`,
  old_ref: s.act1961.replace(/^Sec\s+/i, ''),
  new_ref: s.act2025,
  topic: s.topic,
  created_at: '2026-04-01'
}));

type TaxTab = 'tds' | 'returns' | 'tools';

export const TaxCenterView: React.FC = () => {
  const { vouchers = [], ledgers = [], groups = [], activeCompany, currentDate, setActiveView, openTab } = useApp();
  const { tr } = useTranslation();
  const [activeTab, setActiveTab] = useState<TaxTab>('tds');
  const [actPreference, setActPreference] = useState<TaxActPreference>('auto');
  const [challans, setChallans] = useState<TdsChallanRecord[]>([]);
  const [dbDeductions, setDbDeductions] = useState<TdsDeductionRegisterRow[]>([]);
  const [booksNetProfitPaise, setBooksNetProfitPaise] = useState<number | null>(null);
  const [sectionMap, setSectionMap] = useState<SectionMapRecord[]>(FALLBACK_SECTION_MAP);
  const [assetBlocks, setAssetBlocks] = useState<TaxDepreciationResult[]>([]);
  const [totalDepPaise, setTotalDepPaise] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fyStartYear = Number((activeCompany?.financialYearStart || '').slice(0, 4)) || undefined;
  const startYrNum = fyStartYear || new Date().getFullYear();
  const fyId = `fy_${startYrNum}_${String(startYrNum + 1).slice(-2)}`;

  const loadTaxData = async () => {
    const [challansRes, dedRes, profitRes, mapRes, depRes] = await Promise.allSettled([
      typeof taxService.getTdsChallans === 'function' ? taxService.getTdsChallans('ALL') : Promise.resolve([]),
      typeof taxService.listTdsDeductions === 'function' ? taxService.listTdsDeductions() : Promise.resolve([]),
      typeof taxService.getBooksProfit === 'function'
        ? taxService.getBooksProfit(activeCompany?.financialYearStart, activeCompany?.financialYearEnd)
        : Promise.resolve(null),
      typeof taxService.getSectionMap === 'function' ? taxService.getSectionMap() : Promise.resolve([]),
      typeof taxService.computeTaxDepreciation === 'function' ? taxService.computeTaxDepreciation(fyId) : Promise.resolve(null)
    ]);
    if (challansRes.status === 'fulfilled' && Array.isArray(challansRes.value)) setChallans(challansRes.value);
    if (dedRes.status === 'fulfilled' && Array.isArray(dedRes.value)) setDbDeductions(dedRes.value);
    if (profitRes.status === 'fulfilled' && profitRes.value && typeof profitRes.value.netProfitPaise === 'number') {
      setBooksNetProfitPaise(profitRes.value.netProfitPaise);
    }
    if (mapRes.status === 'fulfilled' && Array.isArray(mapRes.value) && mapRes.value.length > 0) setSectionMap(mapRes.value);
    if (depRes.status === 'fulfilled' && depRes.value) {
      setAssetBlocks(depRes.value.blocks || []);
      setTotalDepPaise(depRes.value.totalAllowableDepreciationPaise || 0);
    }
  };

  useEffect(() => {
    void loadTaxData();
  }, [fyId, vouchers.length]);

  const totalChallansPaidPaise = challans.reduce((s, c) => s + (c.amount_paise || 0), 0);

  const tdsRecords: TdsRecord[] = useMemo(() => {
    if (dbDeductions.length > 0) {
      return dbDeductions.map((d) => ({
        id: d.id,
        voucherNo: d.voucherNo,
        date: d.deductedOn,
        partyName: d.partyName,
        pan: d.pan || '',
        section: d.sectionCode,
        grossAmountPaise: d.basePaise,
        ratePercent: (d.rateBp || 0) / 100,
        tdsDeductedPaise: d.tdsPaise,
        challanNo: d.challanNo || undefined,
        isPaid: Boolean(d.challanId)
      }));
    }

    const list: TdsRecord[] = [];
    let paidRemaining = totalChallansPaidPaise;
    vouchers.forEach((v) => {
      if (v.isCancelled || v.isOptional) return;
      v.entries.forEach((entry) => {
        const ledger = ledgers.find((l) => l.id === entry.ledgerId);
        const nameLower = ledger?.name.toLowerCase() || '';
        if (nameLower.includes('tds') || nameLower.includes('tax deducted')) {
          const otherEntry = v.entries.find((e) => e.ledgerId !== entry.ledgerId && e.type === 'Cr');
          const isPaid = paidRemaining >= entry.amountPaise && entry.amountPaise > 0;
          if (isPaid) paidRemaining -= entry.amountPaise;
          list.push({
            id: entry.id,
            voucherNo: v.voucherNumber,
            date: v.date,
            partyName: v.partyName || otherEntry?.ledgerName || 'Vendor / Party',
            pan: ledger?.gstin && ledger.gstin.length >= 12 ? ledger.gstin.slice(2, 12) : '',
            section: nameLower.includes('194j') ? '194J_PROF' : nameLower.includes('194i') ? '194I' : '194C',
            grossAmountPaise: v.subtotalPaise || entry.amountPaise * 10,
            ratePercent: nameLower.includes('194j') ? 10 : 2,
            tdsDeductedPaise: entry.amountPaise,
            isPaid
          });
        }
      });
    });
    return list;
  }, [dbDeductions, vouchers, ledgers, totalChallansPaidPaise]);

  const fallbackProfitPaise = useMemo(() => {
    let salesTotal = 0;
    let expenseTotal = 0;
    vouchers.forEach((v) => {
      if (v.isCancelled || v.isOptional) return;
      if (v.voucherType === 'Sales') salesTotal += v.subtotalPaise || 0;
      if (v.voucherType === 'Purchase' || v.voucherType === 'Payment') expenseTotal += v.subtotalPaise || 0;
    });
    return salesTotal - expenseTotal;
  }, [vouchers]);

  const effectiveProfitPaise = booksNetProfitPaise !== null ? booksNetProfitPaise : fallbackProfitPaise;

  const handleRecordChallan = async (data: {
    challanNo: string;
    bsrCode: string;
    date: string;
    amountPaise: number;
    sectionCode?: string;
    deductionIds?: string[];
  }) => {
    setErrorMsg(null);
    await taxService.recordTdsChallan({
      challanNo: data.challanNo,
      bsrCode: data.bsrCode,
      date: data.date,
      sectionCode: data.sectionCode || '194C',
      amountPaise: data.amountPaise,
      filingQuarter: quarterFromDate(data.date),
      deductionIds: data.deductionIds
    });
    setStatusMsg(`Recorded Challan ${data.challanNo} cleanly.`);
    await loadTaxData();
  };

  const resolvedActMode = resolveActMode(actPreference, activeCompany?.financialYearStart);
  const fyLabel = fyStartYear ? `${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}` : '2026-27';
  const advDepRows = assetBlocks.map((b) => ({
    block: b.blockName,
    rate: (b.rateBp || 0) / 100,
    openingPaise: b.openingWdvPaise,
    additionsPaise: b.additionsFullPaise + b.additionsHalfPaise,
    depPaise: b.allowableDepreciationPaise
  }));

  const tabs: Array<{ id: TaxTab; label: string; icon: React.ElementType }> = [
    { id: 'tds', label: tr('Monthly TDS & Challans'), icon: FileSpreadsheet },
    { id: 'returns', label: tr('Quarterly Returns (26Q / 16A / 27EQ)'), icon: Award },
    { id: 'tools', label: tr('More Tax & Planning Tools'), icon: Calculator }
  ];

  const handleOpenSettingsTax = () => {
    if (openTab) openTab('configure', 'Settings', { settingsTab: 'gst' });
    else setActiveView('configure');
  };

  return (
    <div className="h-full min-h-0 bg-app text-fg overflow-y-auto p-3 md:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3.5 rounded-xl border border-line shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-app hover:border-accent border border-line text-fg-secondary hover:text-fg transition"
            title={tr('Back to Home (Esc)')}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
            <ReceiptText className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">{tr('TDS, TCS & Income Tax Center')}</h1>
            <p className="text-xs text-fg-muted">
              {tr('Track vendor TDS deductions, record bank Challan 281 deposits, and download Form 26Q / 16A')}
            </p>
          </div>
        </div>
      </div>

      {statusMsg && <div className="p-2.5 rounded-xl bg-[var(--success-soft)] border border-success/40 text-success text-xs font-medium">{statusMsg}</div>}
      {errorMsg && <div className="p-2.5 rounded-xl bg-[var(--danger-soft)] border border-danger/40 text-danger text-xs font-medium">{errorMsg}</div>}

      <div
        onKeyDown={(e) =>
          handleHorizontalTabKeyDown(
            e,
            tabs.map((x) => x.id),
            activeTab,
            setActiveTab
          )
        }
        className="bg-surface p-1 rounded-xl border border-line flex flex-wrap gap-1 w-fit text-xs shadow-sm"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              data-hub-tab="true"
              aria-pressed={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg font-medium transition flex items-center space-x-1.5 ${
                activeTab === t.id
                  ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                  : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {(activeTab === 'tds' || activeTab === 'returns') && (
        <TaxHowItWorksStrip activeTab={activeTab} onJumpTab={(tId) => setActiveTab(tId)} />
      )}

      {activeTab === 'tds' && (
        <TdsRegisterSection records={tdsRecords} challans={challans} actMode={resolvedActMode} onRecordChallan={handleRecordChallan} />
      )}
      {activeTab === 'returns' && (
        <Form26QAnd16ASection
          ledgers={ledgers}
          groups={groups}
          companyName={activeCompany?.name || 'Company'}
          fyLabel={fyLabel}
          defaultDate={currentDate}
          onError={setErrorMsg}
          onGoToTdsTab={() => setActiveTab('tds')}
          onOpenSettingsTax={handleOpenSettingsTax}
        />
      )}
      {activeTab === 'tools' && (
        <TaxPlanningToolsSection
          estimatedProfitPaise={effectiveProfitPaise}
          advDepRows={advDepRows}
          fyStartYear={fyStartYear}
          fyId={fyId}
          fyLabel={fyLabel}
          resolvedActMode={resolvedActMode}
          actPreference={actPreference}
          onChangeActPreference={setActPreference}
          assetBlocks={assetBlocks}
          totalDepPaise={totalDepPaise}
          sectionMap={sectionMap}
          onRefresh={loadTaxData}
          onStatus={setStatusMsg}
        />
      )}
    </div>
  );
};
