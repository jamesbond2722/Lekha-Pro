import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { findMissingEinvoiceDetails, type MissingMasterRecord } from '../../shared/pinCodeValidator';
import { AlterMasterModal } from '../masters/AlterMasterModal';
import type { Ledger } from '../../types';

/**
 * Phase 4A-2: "Fix missing details" list for e-Invoicing (Form GST INV-01 v1.1).
 * Scans the active Company and Party Ledgers for missing/invalid GSTIN, Address,
 * City (Loc), 6-digit PIN Code (Pin), or State Code, with a direct Open button
 * that jumps to the exact Company or Party Master screen. Never auto-fills data.
 */
export const EinvoiceMissingDetailsCard: React.FC = () => {
  const { activeCompany, ledgers, setIsCompanyModalOpen, refreshData } = useApp();
  const [editingLedger, setEditingLedger] = useState<Ledger | null>(null);

  const missingRows = useMemo(
    () => findMissingEinvoiceDetails({ company: activeCompany, ledgers }),
    [activeCompany, ledgers]
  );

  const handleOpenRow = (row: MissingMasterRecord) => {
    if (row.entityKind === 'company') {
      setIsCompanyModalOpen(true);
      return;
    }
    const found = ledgers.find((l) => l.id === row.id) || null;
    setEditingLedger(found);
  };

  return (
    <div className="bg-surface border border-line rounded-xl p-4 space-y-3 shadow-sm text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-warning" />
          <div>
            <h3 className="font-bold text-fg text-sm">e-Invoice Master Readiness — Fix Missing Details</h3>
            <p className="text-xs text-fg-muted">
              Company and party masters missing GSTIN, Address, City, or 6-digit PIN required by Form GST INV-01.
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-app border border-line font-semibold text-fg">
          {missingRows.length} incomplete
        </span>
      </div>

      {missingRows.length === 0 ? (
        <div className="p-3 rounded bg-app border border-line text-success font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Company profile and all party ledgers have complete GSTIN, Address, City, and 6-digit PIN details.</span>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto border border-line rounded-lg divide-y divide-line">
          {missingRows.map((row) => (
            <div key={`${row.entityKind}_${row.id}`} className="px-3 py-2 bg-app flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="font-semibold text-fg">
                  {row.name}{' '}
                  <span className="text-fg-muted font-normal">({row.groupName})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {row.missingFields.map((f) => (
                    <span key={f} className="px-1.5 py-0.5 rounded bg-danger/10 text-danger font-medium">
                      Missing: {f}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleOpenRow(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface hover:border-accent text-accent font-semibold shrink-0"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <AlterMasterModal
        isOpen={Boolean(editingLedger)}
        ledgerToEdit={editingLedger}
        onClose={() => setEditingLedger(null)}
        onSaved={() => {
          setEditingLedger(null);
          void refreshData();
        }}
      />
    </div>
  );
};
