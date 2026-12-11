import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BrsReconciliationTable } from './BrsReconciliationTable';
import { ChequeItem, ChequeRegisterSection } from './ChequeRegisterSection';
import { PdcRegisterSection } from './PdcRegisterSection';
import { BrsSummaryCards } from './BrsSummaryCards';
import { CashDenominationSection } from './CashDenominationSection';
import { ChequeBookModal, ChequePrintModal } from './ChequeBookAndPrintModals';
import { ChequeBounceModal, PaymentAdviceModal } from './ChequeBounceAndAdviceModals';
import { useBankingData } from './useBankingData';
import { ArrowLeft, Calendar, CheckSquare, ChevronDown, Coins, Download, FileSpreadsheet, Landmark, Sparkles, Upload } from 'lucide-react';
import { BankAutoRulesPanel } from './BankAutoRulesPanel';
import { SearchableSelect } from '../common/SearchableSelect';
import { handleHorizontalTabKeyDown } from '../../utils/tabKeyboardNav';
import { useTranslation } from '../../i18n/LanguageContext';

export const BankingBrsView: React.FC = () => {
  const { setActiveView } = useApp();
  const { tr } = useTranslation();
  const data = useBankingData();
  const [activeTab, setActiveTab] = useState<'brs' | 'cheques' | 'pdc' | 'cash' | 'rules'>('brs');
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [showNewBookModal, setShowNewBookModal] = useState(false);
  const [printTarget, setPrintTarget] = useState<{ open: boolean; cheque: ChequeItem | null }>({ open: false, cheque: null });
  const [bounceTarget, setBounceTarget] = useState<ChequeItem | null>(null);

  return (
    <div className="h-full min-h-0 bg-app text-fg overflow-y-auto p-4 md:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4 rounded-xl border border-line shadow-sm">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-app hover:border-accent border border-line text-fg-secondary hover:text-fg transition"
            title="Back to Home (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="p-2 rounded-xl bg-accent-soft text-accent shrink-0">
            <Landmark className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base font-bold text-fg">{tr('Banking & Bank Reconciliation (BRS)')}</h1>
            <p className="text-xs text-fg-muted">{tr('Reconcile statements, manage cheque books, print cheques & monitor cash limits')}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={data.fileInputRef} type="file" accept=".csv,.txt" onChange={data.handleStatementCsv} className="hidden" />
          <div className="min-w-[210px]">
            <SearchableSelect
              ariaLabel="Select Bank Ledger"
              value={data.selectedLedgerId}
              options={data.bankLedgers.map((l) => ({
                id: l.id,
                label: l.name,
                searchText: l.name
              }))}
              onChange={(id) => data.setSelectedLedgerId(id)}
              placeholder={tr('Select bank ledger...')}
              className="font-semibold"
            />
          </div>

          <button
            type="button"
            onClick={() => data.fileInputRef.current?.click()}
            className="px-3.5 py-1.5 rounded-lg bg-accent hover:opacity-95 text-accent-fg text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{tr('Import Statement CSV')}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMoreActions((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-surface-subtle hover:bg-app border border-line hover:border-accent text-fg text-xs font-medium flex items-center gap-1.5 transition"
            >
              <span>{tr('More Bank Actions')}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showMoreActions && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 w-56 bg-surface border border-line rounded-xl shadow-xl z-40 p-1.5 text-xs space-y-0.5"
                onMouseLeave={() => setShowMoreActions(false)}
              >
                <div className="px-2 py-1 text-[11px] font-semibold text-fg-muted uppercase tracking-wider">
                  {tr('Export Payment Batch CSV')}
                </div>
                {([
                  ['STANDARD', 'Standard Payment CSV'],
                  ['HDFC', 'HDFC Bank Payment CSV'],
                  ['ICICI', 'ICICI Bank Payment CSV'],
                  ['SBI', 'SBI Payment CSV']
                ] as const).map(([fmt, label]) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      setShowMoreActions(false);
                      void data.handleExportVendorPaymentCsv(fmt);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-app text-fg flex items-center gap-2 transition"
                  >
                    <Download className="w-3.5 h-3.5 text-success shrink-0" />
                    <span>{tr(label)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {data.statusBanner && (
        <div className="p-3 rounded-xl bg-[var(--success-soft)] border border-success/40 text-success text-xs font-medium">
          {data.statusBanner}
        </div>
      )}

      <BrsSummaryCards
        bookBalancePaise={data.bookBalancePaise}
        unpresentedChequesPaise={data.unpresentedChequesPaise}
        uncreditedDepositsPaise={data.uncreditedDepositsPaise}
        bankStatementBalancePaise={data.bankStatementBalancePaise}
      />

      <div
        onKeyDown={(e) =>
          handleHorizontalTabKeyDown(e, ['brs', 'cheques', 'pdc', 'cash', 'rules'] as const, activeTab, setActiveTab)
        }
        className="bg-surface p-1 rounded-xl border border-line flex flex-wrap gap-1 w-fit text-xs shadow-sm"
      >
        <button type="button" data-hub-tab="true" aria-pressed={activeTab === 'brs'} onClick={() => setActiveTab('brs')}
          className={`px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${activeTab === 'brs' ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'}`}>
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{tr('BRS Reconciliation')} ({data.brsRows.length})</span>
        </button>
        <button type="button" data-hub-tab="true" aria-pressed={activeTab === 'cheques'} onClick={() => setActiveTab('cheques')}
          className={`px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${activeTab === 'cheques' ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'}`}>
          <CheckSquare className="w-3.5 h-3.5" />
          <span>{tr('Cheque Register')} ({data.cheques.length})</span>
        </button>
        <button type="button" data-hub-tab="true" aria-pressed={activeTab === 'pdc'} onClick={() => setActiveTab('pdc')}
          className={`px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${activeTab === 'pdc' ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'}`}>
          <Calendar className="w-3.5 h-3.5" />
          <span>{tr('Post-Dated Vouchers')} ({data.pdcItems.length})</span>
        </button>
        <button type="button" data-hub-tab="true" aria-pressed={activeTab === 'cash'} onClick={() => setActiveTab('cash')}
          className={`px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${activeTab === 'cash' ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'}`}>
          <Coins className="w-3.5 h-3.5" />
          <span>{tr('Cash Counter & Limits')}</span>
        </button>
        <button type="button" data-hub-tab="true" aria-pressed={activeTab === 'rules'} onClick={() => setActiveTab('rules')}
          className={`px-3.5 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${activeTab === 'rules' ? 'bg-accent text-accent-fg font-semibold shadow-sm' : 'text-fg-secondary hover:text-fg hover:bg-surface-subtle'}`}>
          <Sparkles className="w-3.5 h-3.5" />
          <span>{tr('Auto-Rules')}</span>
        </button>
      </div>

      {activeTab === 'brs' && (
        <BrsReconciliationTable
          rows={data.brsRows}
          onReconcile={data.handleReconcile}
          onUnreconcile={data.handleUnreconcile}
          onOpenAdvice={(vId) => void data.handleOpenPaymentAdvice(vId)}
          loading={data.loading}
        />
      )}
      {activeTab === 'cheques' && (
        <ChequeRegisterSection
          cheques={data.cheques}
          chequeBooks={data.chequeBooks}
          onIssueCheque={data.handleIssueCheque}
          onUpdateStatus={data.handleUpdateChequeStatus}
          onOpenNewBook={() => setShowNewBookModal(true)}
          onPrintCheque={(cheque) => setPrintTarget({ open: true, cheque })}
          onBounceClick={(cheque) => setBounceTarget(cheque)}
          onOpenAdvice={(vId) => void data.handleOpenPaymentAdvice(vId)}
        />
      )}
      {activeTab === 'pdc' && (
        <PdcRegisterSection items={data.pdcItems} onRegularize={data.handleRegularizePdc} />
      )}
      {activeTab === 'cash' && (
        <CashDenominationSection
          cashLedgers={data.cashLedgers.length > 0 ? data.cashLedgers : data.bankLedgers}
          currentDate={data.currentDate}
          onStatusBanner={data.setStatusBanner}
        />
      )}
      {activeTab === 'rules' && (
        <BankAutoRulesPanel
          bankLedgerId={data.selectedLedgerId}
          bankLedgerName={data.selectedLedger?.name || 'Bank'}
          ledgers={data.ledgers}
          onStatusBanner={data.setStatusBanner}
        />
      )}

      {showNewBookModal && (
        <ChequeBookModal
          bankName={data.selectedLedger?.name || 'Bank'}
          onClose={() => setShowNewBookModal(false)}
          onSave={data.handleCreateChequeBook}
        />
      )}

      {printTarget.open && (
        <ChequePrintModal
          cheque={printTarget.cheque}
          bankName={data.selectedLedger?.name || 'Bank'}
          initialLayout={data.printLayout}
          onSaveLayout={data.handleSavePrintConfig}
          onClose={() => setPrintTarget({ open: false, cheque: null })}
        />
      )}

      {bounceTarget && (
        <ChequeBounceModal
          cheque={bounceTarget}
          ledgers={data.ledgers}
          onClose={() => setBounceTarget(null)}
          onConfirm={(opts) => data.handleUpdateChequeStatus(bounceTarget.id, 'BOUNCED', opts)}
        />
      )}

      {data.activeAdvice && (
        <PaymentAdviceModal
          advice={data.activeAdvice}
          onClose={() => data.setActiveAdvice(null)}
        />
      )}
    </div>
  );
};
