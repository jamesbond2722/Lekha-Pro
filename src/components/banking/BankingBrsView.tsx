import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { BrsReconciliationTable, BrsRow } from './BrsReconciliationTable';
import { ChequeRegisterSection, ChequeItem } from './ChequeRegisterSection';
import { bankingService } from '../../services/bankingService';
import { formatPaise } from '../../utils/formatters';
import { Building2, Landmark, CheckSquare, Layers, FileSpreadsheet } from 'lucide-react';

export const BankingBrsView: React.FC = () => {
  const { ledgers, vouchers } = useApp();
  const bankLedgers = ledgers.filter(
    (l) => l.isBankOrCash || l.groupId?.includes('bank') || l.name.toLowerCase().includes('bank')
  );

  const [selectedLedgerId, setSelectedLedgerId] = useState<string>(bankLedgers[0]?.id || '');
  const [activeTab, setActiveTab] = useState<'brs' | 'cheques'>('brs');
  const [loading, setLoading] = useState(false);
  const [cheques, setCheques] = useState<ChequeItem[]>([]);
  const [brsRows, setBrsRows] = useState<BrsRow[]>([]);

  useEffect(() => {
    if (!selectedLedgerId && bankLedgers.length > 0) {
      setSelectedLedgerId(bankLedgers[0].id);
    }
  }, [bankLedgers, selectedLedgerId]);

  // Compute BRS rows and book balance from vouchers
  useEffect(() => {
    if (!selectedLedgerId) return;

    const rows: BrsRow[] = [];
    vouchers.forEach((v) => {
      v.entries.forEach((entry) => {
        if (entry.ledgerId === selectedLedgerId) {
          const isDr = entry.type === 'Dr';
          const otherEntry = v.entries.find((e) => e.ledgerId !== selectedLedgerId);
          rows.push({
            entryId: entry.id,
            voucherId: v.id,
            voucherNo: v.voucherNumber,
            voucherType: v.voucherType,
            date: v.date,
            partyName: otherEntry?.ledgerName || v.partyName || 'Bank Transaction',
            debitPaise: isDr ? entry.amountPaise : 0,
            creditPaise: !isDr ? entry.amountPaise : 0,
            bankClearingDate: (entry as any).bankDate || null
          });
        }
      });
    });

    setBrsRows(rows.sort((a, b) => b.date.localeCompare(a.date)));
  }, [selectedLedgerId, vouchers]);

  // Compute BRS sums
  const selectedLedger = ledgers.find((l) => l.id === selectedLedgerId);
  const openingPaise = selectedLedger?.openingBalancePaise || 0;
  const isOpeningDr = selectedLedger?.openingBalanceType !== 'Cr';

  let bookBalancePaise = isOpeningDr ? openingPaise : -openingPaise;
  let unpresentedChequesPaise = 0; // Credit in bank book, not yet cleared in bank
  let uncreditedDepositsPaise = 0; // Debit in bank book, not yet credited by bank

  brsRows.forEach((r) => {
    bookBalancePaise += (r.debitPaise - r.creditPaise);
    if (!r.bankClearingDate) {
      if (r.creditPaise > 0) unpresentedChequesPaise += r.creditPaise;
      if (r.debitPaise > 0) uncreditedDepositsPaise += r.debitPaise;
    }
  });

  // Balance per Bank Statement = Book Balance + Unpresented Cheques - Uncredited Deposits
  const bankStatementBalancePaise = bookBalancePaise + unpresentedChequesPaise - uncreditedDepositsPaise;

  const handleReconcile = async (entryId: string, bankDate: string) => {
    try {
      await bankingService.reconcileEntry({
        voucherEntryId: entryId,
        bankLedgerId: selectedLedgerId,
        bankDate
      });
    } catch {
      // IPC fallback update locally
    }
    setBrsRows((prev) =>
      prev.map((r) => (r.entryId === entryId ? { ...r, bankClearingDate: bankDate } : r))
    );
  };

  const handleIssueCheque = async (data: { chequeNo: string; payee: string; date: string; amountPaise: number }) => {
    const newItem: ChequeItem = {
      id: `chk_${Date.now()}`,
      chequeNo: data.chequeNo,
      bankName: selectedLedger?.name || 'Bank',
      payee: data.payee,
      date: data.date,
      amountPaise: data.amountPaise,
      status: 'ISSUED'
    };
    try {
      await bankingService.issueCheque({
        bankLedgerId: selectedLedgerId,
        chequeNo: data.chequeNo,
        date: data.date,
        payee: data.payee,
        amountPaise: data.amountPaise
      });
    } catch {
      // local fallback
    }
    setCheques((prev) => [newItem, ...prev]);
  };

  const handleUpdateChequeStatus = async (id: string, status: 'CLEARED' | 'BOUNCED' | 'CANCELLED') => {
    try {
      const mapped = status.toLowerCase() as any;
      await bankingService.updateChequeStatus({ chequeRegisterId: id, status: mapped });
    } catch {
      // fallback
    }
    setCheques((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
  };

  return (
    <div className="h-full flex flex-col bg-[#0A192F] text-slate-100 overflow-y-auto p-4 space-y-4">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102A45] p-3.5 rounded border border-[#234E70]">
        <div className="flex items-center space-x-3">
          <Landmark className="w-6 h-6 text-amber-400" />
          <div>
            <h1 className="text-base font-bold text-white font-mono uppercase tracking-wider">
              Banking & Bank Reconciliation (BRS)
            </h1>
            <p className="text-xs text-slate-400">
              Match company cash book with bank statement per ICAI Standards
            </p>
          </div>
        </div>

        {/* Bank Ledger Selector */}
        <div className="flex items-center space-x-2">
          <label className="text-xs font-semibold text-slate-300">Select Bank A/c:</label>
          <select
            value={selectedLedgerId}
            onChange={(e) => setSelectedLedgerId(e.target.value)}
            className="bg-[#0B1E32] border border-[#2A5580] text-amber-300 text-xs font-bold font-mono px-3 py-1.5 rounded focus:outline-none focus:ring-1 focus:ring-amber-400"
          >
            {bankLedgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* BRS Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
          <div className="text-slate-400 font-mono">1. Balance as per Books</div>
          <div className="text-base font-bold font-num text-white mt-1">
            {formatPaise(Math.abs(bookBalancePaise))} {bookBalancePaise >= 0 ? 'Dr' : 'Cr'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Company Ledger Balance</div>
        </div>

        <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
          <div className="text-emerald-400 font-mono">+ Unpresented Cheques</div>
          <div className="text-base font-bold font-num text-emerald-400 mt-1">
            {formatPaise(unpresentedChequesPaise)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Issued but not in bank</div>
        </div>

        <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
          <div className="text-rose-400 font-mono">- Uncredited Deposits</div>
          <div className="text-base font-bold font-num text-rose-300 mt-1">
            {formatPaise(uncreditedDepositsPaise)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Deposited but not cleared</div>
        </div>

        <div className="bg-[#143A5E] p-3 rounded border border-amber-500/50 shadow">
          <div className="text-amber-300 font-mono font-bold">4. Balance per Bank Statement</div>
          <div className="text-base font-bold font-num text-amber-300 mt-1">
            {formatPaise(Math.abs(bankStatementBalancePaise))} {bankStatementBalancePaise >= 0 ? 'Cr' : 'Dr'}
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5">Reconciled Statement Total</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-2 border-b border-[#234E70] pb-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('brs')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition flex items-center space-x-1.5 ${
            activeTab === 'brs'
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>BRS Entry Reconciliation</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('cheques')}
          className={`px-4 py-1.5 rounded font-bold font-mono transition flex items-center space-x-1.5 ${
            activeTab === 'cheques'
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-slate-300 hover:bg-[#16385B]'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Cheque Register ({cheques.length})</span>
        </button>
      </div>

      {/* Content */}
      {activeTab === 'brs' ? (
        <BrsReconciliationTable
          rows={brsRows}
          onReconcile={handleReconcile}
          loading={loading}
        />
      ) : (
        <ChequeRegisterSection
          cheques={cheques}
          onIssueCheque={handleIssueCheque}
          onUpdateStatus={handleUpdateChequeStatus}
        />
      )}
    </div>
  );
};
