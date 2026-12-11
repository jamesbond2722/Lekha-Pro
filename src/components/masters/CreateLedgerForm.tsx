import React, { useMemo, useRef, useState } from 'react';
import { Ledger, INDIAN_STATES } from '../../types';
import { LedgerExtendedFields } from './LedgerExtendedFields';
import { LedgerQuickGroupModal } from './LedgerQuickGroupModal';
import { SearchableSelect } from '../common/SearchableSelect';
import { Check, AlertCircle, AlertTriangle, ChevronDown, ChevronRight, FolderPlus } from 'lucide-react';
import { useLedgerFormState } from './useLedgerFormState';
import { focusNextFormControl, handleMasterFormKeyDown } from '../../utils/formEnterFlow';
import { useTranslation } from '../../i18n/LanguageContext';
import { buildHierarchicalGroupOptions } from '../../shared/groupOptionHierarchy';
import { NumericTextInput } from '../common/inputs';

interface CreateLedgerFormProps {
  ledgerToEdit?: Ledger | null;
  onSuccess?: (createdId: string, createdName: string, type: 'ledger') => void;
  onCancel: () => void;
}

export const CreateLedgerForm: React.FC<CreateLedgerFormProps> = ({
  ledgerToEdit,
  onSuccess,
  onCancel
}) => {
  const form = useLedgerFormState(ledgerToEdit, onSuccess);
  const { tr, tm } = useTranslation();
  const [isInlineGroupOpen, setIsInlineGroupOpen] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(() =>
    Boolean(
      ledgerToEdit &&
        (ledgerToEdit.phone ||
          ledgerToEdit.email ||
          ledgerToEdit.city ||
          ledgerToEdit.pinCode ||
          ledgerToEdit.address ||
          ledgerToEdit.bankAccountNo ||
          ledgerToEdit.bankIfsc ||
          ledgerToEdit.alias ||
          ledgerToEdit.localName ||
          ledgerToEdit.creditPeriodDays ||
          ledgerToEdit.creditLimitPaise)
    )
  );
  const formRef = useRef<HTMLFormElement>(null);

  const isCreditor =
    form.selectedGroup?.name === 'Sundry Creditors' || form.effectiveLine?.startsWith('BS.L.C.TP');
  const isPartyLedger =
    isCreditor ||
    form.selectedGroup?.name === 'Sundry Debtors' ||
    form.effectiveLine?.startsWith('BS.A.C.TR') ||
    /debtor|creditor|party|vendor|supplier|customer/i.test(form.selectedGroup?.name || '') ||
    Boolean(form.gstin);

  const groupOptions = useMemo(
    () =>
      buildHierarchicalGroupOptions({
        groups: form.groups,
        tm,
        tr,
        includePrimaryOption: false
      }),
    [form.groups, tm, tr]
  );

  return (
    <div className="relative">
      <form
        ref={formRef}
        onSubmit={form.handleSubmit}
        onKeyDown={handleMasterFormKeyDown}
        className="space-y-3 text-xs max-h-[80vh] overflow-y-auto pr-1"
      >
        {form.error && (
          <div className="p-2.5 rounded bg-app border border-danger text-danger flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-danger shrink-0" />
            <span>{form.error}</span>
          </div>
        )}

        {form.hasVouchers && (
          <div className="p-2.5 bg-app border border-accent rounded text-accent flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Existing Vouchers Recorded</div>
              <div className="text-xs text-accent">
                This ledger has active voucher entries. Modifying opening balance will alter trial balance and report totals.
              </div>
              <label className="flex items-center gap-2 mt-1.5 cursor-pointer text-fg font-semibold">
                <input
                  type="checkbox"
                  checked={form.confirmWithVouchers}
                  onChange={(e) => form.setConfirmWithVouchers(e.target.checked)}
                  className="rounded border-accent"
                />
                <span>I understand and confirm opening balance alteration</span>
              </label>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="ledger-name-input" className="block text-accent font-bold uppercase font-mono mb-1">
            {tr('Ledger Name *')}
          </label>
          <input
            id="ledger-name-input"
            type="text"
            required
            autoFocus
            value={form.ledgerName}
            onChange={(e) => form.setLedgerName(e.target.value)}
            placeholder={tr('e.g. Reliance Retail Ltd or Axis Bank')}
            className="w-full bg-app border border-line focus:border-accent rounded px-3 py-1.5 text-sm text-fg focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="block text-fg-muted font-semibold">{tr('Under (Account Group) *')}</span>
            <button
              type="button"
              onClick={() => setIsInlineGroupOpen(true)}
              className="inline-flex items-center gap-1 text-accent hover:underline font-mono font-semibold text-xs"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{tr('+ New Group (Alt+C)')}</span>
            </button>
          </div>
          <SearchableSelect
            id="ledger-group-select"
            ariaLabel="Under (Account Group)"
            value={form.groupId}
            options={groupOptions}
            onChange={(id) => form.setGroupId(id)}
            onEnter={() => {
              const groupEl = document.getElementById('ledger-group-select');
              focusNextFormControl(formRef.current, groupEl);
            }}
            onAltC={() => setIsInlineGroupOpen(true)}
            placeholder={tr('Search account group (e.g. Sundry Debtors, Indirect Expenses)...')}
            className="py-1.5 text-sm"
          />
        </div>

        {/* Statement Line Mapping feedback */}
        <div className="bg-app border border-line rounded p-2">
          <div className="text-xs font-mono font-bold uppercase text-fg-muted mb-0.5">
            Statement Line Mapping
          </div>
          {form.lineDisplay ? (
            <div className="text-success font-medium flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-success shrink-0" />
              <span>This will appear in the {form.lineDisplay}</span>
            </div>
          ) : (
            <div className="text-accent font-medium flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>Under Suspense A/c (Unmapped by design: must be cleared before finalisation)</span>
            </div>
          )}
        </div>

        {isCreditor && (
          <div className="bg-surface p-2 rounded border border-line">
            <label className="block text-accent font-semibold font-mono text-xs mb-1">
              MSME Classification
            </label>
            <select
              value={form.msmeStatus}
              onChange={(e) => form.setMsmeStatus(e.target.value as any)}
              className="w-full bg-app border border-line rounded px-2 py-1 text-fg text-xs focus:outline-none"
            >
              <option value="NONE">None (Other Trade Payable)</option>
              <option value="MICRO">Micro Enterprise (&le; ₹1 Cr / ₹5 Cr turnover)</option>
              <option value="SMALL">Small Enterprise (&le; ₹10 Cr / ₹50 Cr turnover)</option>
              <option value="MEDIUM">Medium Enterprise (&le; ₹50 Cr / ₹250 Cr turnover)</option>
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <label className="block text-fg-muted font-semibold mb-1">{tr('Opening Balance (₹)')}</label>
            <NumericTextInput
              maxDecimals={2}
              value={form.opBalRupees}
              onChange={(e) => form.setOpBalRupees(e.target.value)}
              placeholder="0.00"
              className="w-full bg-app border border-line rounded px-3 py-1.5 font-mono text-fg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-fg-muted font-semibold mb-1">{tr('Type')}</label>
            <select
              value={form.opBalType}
              onChange={(e) => form.setOpBalType(e.target.value as any)}
              className="w-full bg-app border border-line rounded px-3 py-1.5 text-fg focus:outline-none"
            >
              <option value="Dr">{tr('Debit (Dr)')}</option>
              <option value="Cr">{tr('Credit (Cr)')}</option>
            </select>
          </div>
        </div>

        {(isPartyLedger || showMoreDetails) && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('Party GSTIN')}</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => form.handleGstinChange(e.target.value)}
                placeholder="27ABCDE1234F1Z5"
                className="w-full bg-app border border-line rounded px-3 py-1.5 font-mono uppercase text-fg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-fg-muted font-semibold mb-1">{tr('State')}</label>
              <select
                value={form.state}
                onChange={(e) => form.handleStateChange(e.target.value)}
                className="w-full bg-app border border-line rounded px-3 py-1.5 text-fg focus:outline-none"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowMoreDetails((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        >
          {showMoreDetails ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>{tr(showMoreDetails ? 'Hide More Details' : 'More Details (Phone, Email, Address, Bank, Credit & Local Name)')}</span>
        </button>

        {showMoreDetails && (
          <LedgerExtendedFields
            localName={form.localName} setLocalName={form.setLocalName}
            alias={form.alias} setAlias={form.setAlias}
            phone={form.phone} setPhone={form.setPhone}
            email={form.email} setEmail={form.setEmail}
            city={form.city} setCity={form.setCity}
            pinCode={form.pinCode} setPinCode={form.setPinCode}
            address={form.address} setAddress={form.setAddress}
            creditPeriodDays={form.creditPeriodDays} setCreditPeriodDays={form.setCreditPeriodDays}
            creditLimitRupees={form.creditLimitRupees} setCreditLimitRupees={form.setCreditLimitRupees}
            bankAccountNo={form.bankAccountNo} setBankAccountNo={form.setBankAccountNo}
            bankIfsc={form.bankIfsc} setBankIfsc={form.setBankIfsc}
            bankName={form.bankName} setBankName={form.setBankName}
            bankBranch={form.bankBranch} setBankBranch={form.setBankBranch}
          />
        )}

        <div className="flex justify-end space-x-2 pt-3 border-t border-line">
          <button type="button" onClick={onCancel} className="px-4 py-1.5 rounded-lg bg-app border border-line hover:border-accent text-fg-secondary text-xs font-semibold">
            {tr('Cancel')}
          </button>
          <button type="submit" className="px-5 py-1.5 rounded-lg bg-accent hover:opacity-95 text-accent-fg text-xs font-bold flex items-center space-x-1.5 shadow-sm">
            <Check className="w-3.5 h-3.5" />
            <span>{tr(ledgerToEdit ? 'Update Ledger' : 'Save Ledger')}</span>
          </button>
        </div>
      </form>

      {isInlineGroupOpen && (
        <LedgerQuickGroupModal
          defaultParentId={form.groupId}
          onSuccess={(newGroupId) => {
            form.setGroupId(newGroupId);
            setIsInlineGroupOpen(false);
          }}
          onClose={() => setIsInlineGroupOpen(false)}
        />
      )}
    </div>
  );
};
