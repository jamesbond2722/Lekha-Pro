import React, { useEffect, useState } from 'react';
import { Settings2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getDbBridge } from '../../../services/dbBridge';
import { useApp } from '../../../context/AppContext';
import { LedgerPicker } from '../../common/LedgerPicker';
import type { ItcReversalLedgerMapping } from '../../../../electron/engine/gst/itcReversalJournalBuilder';

export interface SimpleLedgerOption {
  id: string;
  name: string;
  groupId?: string;
  groupName?: string;
}

interface ItcLedgerMappingCardProps {
  ledgers: SimpleLedgerOption[];
  mapping: ItcReversalLedgerMapping;
  onChangeMapping: (next: ItcReversalLedgerMapping) => void;
}

export function autoSuggestItcLedgers(ledgers: SimpleLedgerOption[]): ItcReversalLedgerMapping {
  const findBy = (re: RegExp) => ledgers.find((l) => re.test(l.name));
  const exp = findBy(/itc\s*reversal|ineligible\s*itc|indirect\s*expense/i);
  const igst = findBy(/input\s*igst|igst\s*receivable|igst/i);
  const cgst = findBy(/input\s*cgst|cgst\s*receivable|cgst/i);
  const sgst = findBy(/input\s*sgst|sgst\s*receivable|sgst/i);
  const cess = findBy(/input\s*cess|cess/i);
  return {
    expenseLedgerId: exp?.id || '',
    expenseLedgerName: exp?.name || '',
    inputIgstLedgerId: igst?.id || '',
    inputIgstLedgerName: igst?.name || '',
    inputCgstLedgerId: cgst?.id || '',
    inputCgstLedgerName: cgst?.name || '',
    inputSgstLedgerId: sgst?.id || '',
    inputSgstLedgerName: sgst?.name || '',
    inputCessLedgerId: cess?.id || '',
    inputCessLedgerName: cess?.name || ''
  };
}

export const ItcLedgerMappingCard: React.FC<ItcLedgerMappingCardProps> = ({
  ledgers,
  mapping,
  onChangeMapping
}) => {
  const appCtx = useApp();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const effectiveLedgers = appCtx?.ledgers?.length ? appCtx.ledgers : ledgers;
  const groups = appCtx?.groups || [];

  const isComplete = Boolean(
    mapping.expenseLedgerId &&
      mapping.inputIgstLedgerId &&
      mapping.inputCgstLedgerId &&
      mapping.inputSgstLedgerId
  );

  useEffect(() => {
    if (!isComplete && effectiveLedgers.length > 0 && !mapping.expenseLedgerId) {
      const suggested = autoSuggestItcLedgers(effectiveLedgers);
      if (suggested.expenseLedgerId || suggested.inputCgstLedgerId) {
        onChangeMapping(suggested);
      }
    }
  }, [isComplete, effectiveLedgers, mapping.expenseLedgerId, onChangeMapping]);

  const handleSave = async () => {
    const bridge = getDbBridge();
    if (!bridge?.setCompanyPrefs) return;
    setSaving(true);
    try {
      await bridge.setCompanyPrefs({ 'gst.itcReversalMapping': mapping });
      setSavedNote('Ledger mapping saved.');
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const pickLedger = (
    keyId: keyof ItcReversalLedgerMapping,
    keyName: keyof ItcReversalLedgerMapping,
    id: string,
    explicitName?: string
  ) => {
    const found = effectiveLedgers.find((l) => l.id === id);
    onChangeMapping({
      ...mapping,
      [keyId]: id,
      [keyName]: explicitName || found?.name || ''
    });
  };

  const createForField = (
    keyId: keyof ItcReversalLedgerMapping,
    keyName: keyof ItcReversalLedgerMapping
  ) => {
    if (!appCtx?.openMasterModal) return undefined;
    return () => {
      appCtx.openMasterModal('ledger', (newId: string, newName: string) => {
        pickLedger(keyId, keyName, newId, newName);
      });
    };
  };

  return (
    <div className="border border-line rounded-lg bg-surface p-3 text-sm space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isComplete ? (
            <CheckCircle2 className="w-4 h-4 text-success" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-warning" />
          )}
          <span className="font-semibold text-fg">
            {isComplete ? 'ITC Reversal Ledgers Mapped' : 'Set up ITC Reversal Ledgers before posting'}
          </span>
          {savedNote && <span className="text-success text-xs">{savedNote}</span>}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="px-2.5 py-1 rounded border border-line bg-app hover:border-accent text-fg text-xs inline-flex items-center gap-1"
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>{open ? 'Hide Mapping' : isComplete ? 'Edit Mapping' : 'Set up now'}</span>
        </button>
      </div>

      {open && (
        <div className="pt-2.5 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-fg-muted">ITC Reversal (Dr Expense)</span>
            <LedgerPicker
              ariaLabel="ITC Reversal Expense Ledger"
              ledgers={effectiveLedgers}
              groups={groups}
              groupFilter={['Indirect Expenses', 'Direct Expenses']}
              value={mapping.expenseLedgerId}
              onChange={(id) => pickLedger('expenseLedgerId', 'expenseLedgerName', id)}
              onAltC={createForField('expenseLedgerId', 'expenseLedgerName')}
              placeholder="Search expense ledger..."
              recentScope="itc_mapping_expense"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-fg-muted">Input IGST (Cr)</span>
            <LedgerPicker
              ariaLabel="Input IGST Ledger"
              ledgers={effectiveLedgers}
              groups={groups}
              groupFilter="Duties & Taxes"
              value={mapping.inputIgstLedgerId}
              onChange={(id) => pickLedger('inputIgstLedgerId', 'inputIgstLedgerName', id)}
              onAltC={createForField('inputIgstLedgerId', 'inputIgstLedgerName')}
              placeholder="Search IGST ledger..."
              recentScope="itc_mapping_igst"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-fg-muted">Input CGST (Cr)</span>
            <LedgerPicker
              ariaLabel="Input CGST Ledger"
              ledgers={effectiveLedgers}
              groups={groups}
              groupFilter="Duties & Taxes"
              value={mapping.inputCgstLedgerId}
              onChange={(id) => pickLedger('inputCgstLedgerId', 'inputCgstLedgerName', id)}
              onAltC={createForField('inputCgstLedgerId', 'inputCgstLedgerName')}
              placeholder="Search CGST ledger..."
              recentScope="itc_mapping_cgst"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-fg-muted">Input SGST (Cr)</span>
            <LedgerPicker
              ariaLabel="Input SGST Ledger"
              ledgers={effectiveLedgers}
              groups={groups}
              groupFilter="Duties & Taxes"
              value={mapping.inputSgstLedgerId}
              onChange={(id) => pickLedger('inputSgstLedgerId', 'inputSgstLedgerName', id)}
              onAltC={createForField('inputSgstLedgerId', 'inputSgstLedgerName')}
              placeholder="Search SGST ledger..."
              recentScope="itc_mapping_sgst"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-3.5 py-1.5 rounded bg-accent text-accent-fg text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Ledger Mapping'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
