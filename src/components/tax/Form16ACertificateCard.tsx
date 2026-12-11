import React, { useEffect, useMemo, useState } from 'react';
import { Award, Printer, Settings } from 'lucide-react';
import { taxService } from '../../services/taxService';
import { formatPaise } from '../../utils/formatters';
import type { AccountGroup, Ledger } from '../../types';
import type { Form16ACertificate, Form26QRow } from '../../../electron/engine/tax/tdsChallanAndReturnsEngine';
import { useTranslation } from '../../i18n/LanguageContext';

interface Form16ACertificateCardProps {
  ledgers: Ledger[];
  groups?: AccountGroup[];
  rows: Form26QRow[];
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ALL';
  companyName: string;
  tan: string;
  onError: (msg: string) => void;
  onOpenSettingsTax?: () => void;
}

const EXCLUDED_NAME_RE = /\b(consent\s*fee|fees?\b|charges?\b|salary|wages|rent|commission|expense|income|sales|purchase|tds|gst|cgst|sgst|igst|cess|round\s*off|depreciation|bank|cash)\b/i;
const CREDITOR_GROUP_RE = /creditor|vendor|supplier|contractor|party|payable/i;
const NON_PARTY_GROUP_RE = /expense|income|revenue|sales|purchase|duties|tax|bank|cash|fixed asset|investment|suspense/i;

export function formatPanHuman(pan: string | undefined | null, tr: (s: string) => string): string {
  const clean = (pan || '').trim().toUpperCase();
  if (!clean || clean === 'PANNOTAVBL' || clean === 'NA') {
    return tr('PAN Missing — Update Vendor');
  }
  return clean;
}

export const Form16ACertificateCard: React.FC<Form16ACertificateCardProps> = ({
  ledgers,
  groups = [],
  rows,
  quarter,
  companyName,
  tan,
  onError,
  onOpenSettingsTax
}) => {
  const { tr, tm } = useTranslation();
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [showAllAccounts, setShowAllAccounts] = useState(false);
  const [form16a, setForm16a] = useState<Form16ACertificate | null>(null);

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  const vendorOptions = useMemo(() => {
    const deducteeNames = new Set(rows.map((r) => (r.deducteeName || '').trim().toLowerCase()).filter(Boolean));
    const nonCash = ledgers.filter((l) => !l.isBankOrCash && !l.isTaxLedger);

    const matching = nonCash.filter((l) => deducteeNames.has((l.name || '').trim().toLowerCase()));
    const isPartyAccount = (l: Ledger): boolean => {
      const grp = (l.groupName || groupMap.get(l.groupId) || '').trim();
      if (NON_PARTY_GROUP_RE.test(grp)) return false;
      if (CREDITOR_GROUP_RE.test(grp)) return true;
      if (EXCLUDED_NAME_RE.test(l.name || '')) return false;
      return Boolean(
        l.gstin ||
        l.creditPeriodDays ||
        l.creditLimitPaise ||
        (l.msmeStatus && l.msmeStatus !== 'NONE') ||
        l.openingBalanceType === 'Cr'
      );
    };

    const partyLedgers = nonCash.filter(
      (l) => !deducteeNames.has((l.name || '').trim().toLowerCase()) && isPartyAccount(l)
    );
    const otherLedgers = nonCash.filter(
      (l) =>
        !deducteeNames.has((l.name || '').trim().toLowerCase()) &&
        !partyLedgers.some((p) => p.id === l.id)
    );
    return { matching, partyLedgers, otherLedgers };
  }, [ledgers, rows, groupMap]);

  const availableIds = useMemo(() => {
    const base = [...vendorOptions.matching, ...vendorOptions.partyLedgers];
    return showAllAccounts ? [...base, ...vendorOptions.otherLedgers] : base;
  }, [vendorOptions, showAllAccounts]);

  useEffect(() => {
    if (selectedPartyId && availableIds.some((l) => l.id === selectedPartyId)) return;
    if (vendorOptions.matching.length > 0) {
      setSelectedPartyId(vendorOptions.matching[0].id);
    } else if (vendorOptions.partyLedgers.length > 0) {
      setSelectedPartyId(vendorOptions.partyLedgers[0].id);
    } else {
      setSelectedPartyId('');
    }
  }, [availableIds, vendorOptions, selectedPartyId]);

  const handleLoad16A = async () => {
    if (!selectedPartyId) return;
    try {
      const cert = await taxService.getForm16A(selectedPartyId, quarter === 'ALL' ? '' : quarter);
      setForm16a(cert);
    } catch (err: any) {
      onError(err?.message || 'Could not load Form 16A certificate.');
    }
  };

  const tanLabel = tan.trim() || tr('Add Company TAN in Settings');

  return (
    <div className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-accent shrink-0" />
            <h3 className="font-bold text-fg text-sm">{tr('Vendor TDS Certificate (Form 16A)')}</h3>
          </div>
          <p className="text-[11px] text-fg-muted mt-0.5">
            {tr('Pick a supplier or party whose TDS you deducted to preview and print their certificate.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Deductee Party"
            value={selectedPartyId}
            onChange={(e) => {
              setSelectedPartyId(e.target.value);
              setForm16a(null);
            }}
            className="bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg max-w-xs"
          >
            <option value="">
              {availableIds.length === 0 ? tr('No vendors with TDS found yet') : tr('— Choose Vendor —')}
            </option>
            {vendorOptions.matching.length > 0 && (
              <optgroup label={tr('Vendors with TDS this quarter')}>
                {vendorOptions.matching.map((l) => (
                  <option key={l.id} value={l.id}>{tm(l.name, l.localName)}</option>
                ))}
              </optgroup>
            )}
            {vendorOptions.partyLedgers.length > 0 && (
              <optgroup label={tr('Supplier & Party Ledgers')}>
                {vendorOptions.partyLedgers.map((l) => (
                  <option key={l.id} value={l.id}>{tm(l.name, l.localName)}</option>
                ))}
              </optgroup>
            )}
            {showAllAccounts && vendorOptions.otherLedgers.length > 0 && (
              <optgroup label={tr('All Other Accounts')}>
                {vendorOptions.otherLedgers.map((l) => (
                  <option key={l.id} value={l.id}>{tm(l.name, l.localName)}</option>
                ))}
              </optgroup>
            )}
          </select>

          <button
            type="button"
            disabled={!selectedPartyId}
            onClick={() => void handleLoad16A()}
            className="px-3 py-1.5 rounded-lg bg-app border border-accent text-accent font-semibold disabled:opacity-50 hover:bg-accent-soft transition"
          >
            {tr('Generate Form 16A')}
          </button>

          {form16a && (
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-app border border-line text-fg inline-flex items-center gap-1 hover:border-accent transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{tr('Print')}</span>
            </button>
          )}
        </div>
      </div>

      {vendorOptions.otherLedgers.length > 0 && (
        <label className="inline-flex items-center gap-1.5 text-[11px] text-fg-muted cursor-pointer">
          <input
            type="checkbox"
            checked={showAllAccounts}
            onChange={(e) => setShowAllAccounts(e.target.checked)}
          />
          <span>{tr('Show non-party expense/other accounts in list')}</span>
        </label>
      )}

      {form16a && (
        <div className="bg-app border border-line rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap justify-between gap-2 font-mono border-b border-line pb-2">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>{tr('Deductor')}: <strong>{companyName}</strong> ({tr('TAN')}: {tanLabel})</span>
                {!tan.trim() && onOpenSettingsTax && (
                  <button
                    type="button"
                    onClick={onOpenSettingsTax}
                    className="inline-flex items-center gap-1 text-[11px] text-accent underline hover:opacity-80"
                  >
                    <Settings className="w-3 h-3" />
                    <span>{tr('Add Company TAN in Settings')}</span>
                  </button>
                )}
              </div>
              <div>{tr('Vendor')}: <strong>{tm(form16a.partyName)}</strong> • PAN: <strong>{formatPanHuman(form16a.partyPan, tr)}</strong></div>
            </div>
            <div className="text-right">
              <div>{tr('Quarter')}: <strong>{form16a.quarter || 'All'}</strong> • {tr('Sec')}: <strong>{form16a.sectionCode || 'N/A'}</strong></div>
              <div>{tr('Total TDS Certified')}: <strong className="text-accent">{formatPaise(form16a.totalTdsDeductedPaise)}</strong></div>
            </div>
          </div>
          {form16a.items.length === 0 ? (
            <div className="text-fg-muted py-2">
              {tr(`No TDS deductions found for ${tm(form16a.partyName)} in ${form16a.quarter || 'this FY'}.`)}
            </div>
          ) : (
            <div className="space-y-1 font-mono">
              {form16a.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{it.deductedOn} • Sec {it.sectionCode} • Challan: {it.challanNo || 'Pending'}</span>
                  <span>Gross {formatPaise(it.grossPaise)} → TDS <strong>{formatPaise(it.tdsPaise)}</strong></span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
