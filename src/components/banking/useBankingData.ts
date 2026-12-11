import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BrsRow } from './BrsReconciliationTable';
import { ChequeItem } from './ChequeRegisterSection';
import { PdcItem } from './PdcRegisterSection';
import { bankingService } from '../../services/bankingService';
import type { ChequeBook, ChequeLayoutCoordinates } from '../../../electron/engine/banking/types';
import type { PaymentAdviceData } from '../../../electron/engine/banking/paymentAdviceEngine';
import {
  DEFAULT_CHEQUE_LAYOUT,
  downloadVendorNeftCsv,
  importBankStatementCsvFile,
  mapDbChequesToItems,
  mapFallbackBrsRows
} from './bankingActionsHelper';

export function useBankingData() {
  const { ledgers = [], vouchers = [], currentDate, refreshData } = useApp();

  const bankLedgers = useMemo(
    () => ledgers.filter((l) => l.isBankOrCash || l.groupId?.includes('bank') || l.name.toLowerCase().includes('bank')),
    [ledgers]
  );

  const cashLedgers = useMemo(
    () => ledgers.filter((l) => l.groupId?.toLowerCase().includes('cash') || l.name.toLowerCase().includes('cash')),
    [ledgers]
  );

  const [selectedLedgerId, setSelectedLedgerId] = useState<string>(bankLedgers[0]?.id || '');
  const [loading, setLoading] = useState(false);
  const [cheques, setCheques] = useState<ChequeItem[]>([]);
  const [chequeBooks, setChequeBooks] = useState<ChequeBook[]>([]);
  const [printLayout, setPrintLayout] = useState<ChequeLayoutCoordinates>(DEFAULT_CHEQUE_LAYOUT);
  const [pdcItems, setPdcItems] = useState<PdcItem[]>([]);
  const [brsRows, setBrsRows] = useState<BrsRow[]>([]);
  const [bankExportFormat, setBankExportFormat] = useState<'STANDARD' | 'HDFC' | 'ICICI' | 'SBI'>('STANDARD');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [activeAdvice, setActiveAdvice] = useState<PaymentAdviceData | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!selectedLedgerId && bankLedgers.length > 0) setSelectedLedgerId(bankLedgers[0].id);
  }, [bankLedgers, selectedLedgerId]);

  const loadBankingData = async () => {
    if (!selectedLedgerId) return;
    setLoading(true);
    try {
      const [dbRows, dbCheques, dbPdcs, dbBooks, dbPrintCfg] = await Promise.all([
        bankingService.getBrsRows(selectedLedgerId).catch(() => null),
        bankingService.getChequeRegister({ bankLedgerId: selectedLedgerId }).catch(() => null),
        bankingService.listPdcVouchers().catch(() => null),
        bankingService.listChequeBooks(selectedLedgerId).catch(() => null),
        bankingService.getChequePrintConfig(selectedLedgerId).catch(() => null)
      ]);

      setBrsRows(Array.isArray(dbRows) ? dbRows : mapFallbackBrsRows(vouchers, selectedLedgerId));

      if (Array.isArray(dbCheques)) {
        const selectedName = ledgers.find((l) => l.id === selectedLedgerId)?.name || 'Bank';
        setCheques(mapDbChequesToItems(dbCheques, selectedName));
      }

      if (Array.isArray(dbPdcs)) setPdcItems(dbPdcs);
      if (Array.isArray(dbBooks)) setChequeBooks(dbBooks);
      if (dbPrintCfg?.layout_json) {
        try {
          setPrintLayout({ ...DEFAULT_CHEQUE_LAYOUT, ...JSON.parse(dbPrintCfg.layout_json) });
        } catch {
          setPrintLayout(DEFAULT_CHEQUE_LAYOUT);
        }
      } else {
        setPrintLayout(DEFAULT_CHEQUE_LAYOUT);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBankingData();
  }, [selectedLedgerId, vouchers.length]);

  const selectedLedger = ledgers.find((l) => l.id === selectedLedgerId);
  const openingPaise = selectedLedger?.openingBalancePaise || 0;
  let bookBalancePaise = selectedLedger?.openingBalanceType !== 'Cr' ? openingPaise : -openingPaise;
  let unpresentedChequesPaise = 0;
  let uncreditedDepositsPaise = 0;

  brsRows.forEach((r) => {
    bookBalancePaise += r.debitPaise - r.creditPaise;
    if (!r.bankClearingDate) {
      if (r.creditPaise > 0) unpresentedChequesPaise += r.creditPaise;
      if (r.debitPaise > 0) uncreditedDepositsPaise += r.debitPaise;
    }
  });
  const bankStatementBalancePaise = bookBalancePaise + unpresentedChequesPaise - uncreditedDepositsPaise;

  const handleReconcile = async (entryId: string, bankDate: string) => {
    try {
      await bankingService.reconcileEntry({ voucherEntryId: entryId, bankLedgerId: selectedLedgerId, bankDate });
    } catch { /* offline fallback */ }
    setBrsRows((prev) => prev.map((r) => (r.entryId === entryId ? { ...r, bankClearingDate: bankDate } : r)));
  };

  const handleUnreconcile = async (entryId: string) => {
    try {
      await bankingService.unreconcileEntry(entryId);
    } catch { /* offline fallback */ }
    setBrsRows((prev) => prev.map((r) => (r.entryId === entryId ? { ...r, bankClearingDate: null } : r)));
  };

  const handleStatementCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedLedgerId) return;
    const msg = await importBankStatementCsvFile(file, selectedLedgerId);
    setStatusBanner(msg);
    await loadBankingData();
  };

  const handleCreateChequeBook = async (data: { bookName: string; seriesFrom: number; seriesTo: number; width: number }) => {
    await bankingService.createChequeBook({
      ledgerId: selectedLedgerId,
      bookName: data.bookName || undefined,
      seriesFrom: data.seriesFrom,
      seriesTo: data.seriesTo,
      width: data.width
    });
    setStatusBanner(`Created cheque book (${data.seriesFrom} - ${data.seriesTo}).`);
    await loadBankingData();
  };

  const handleIssueCheque = async (data: {
    chequeNo: string;
    payee: string;
    date: string;
    amountPaise: number;
    chequeBookId?: string;
  }) => {
    try {
      await bankingService.issueCheque({
        bankLedgerId: selectedLedgerId,
        chequeBookId: data.chequeBookId || null,
        chequeNo: data.chequeNo,
        date: data.date,
        payee: data.payee,
        amountPaise: data.amountPaise,
        isPostDated: data.date > currentDate
      });
      await loadBankingData();
    } catch {
      setCheques((prev) => [
        {
          id: `chk_${Date.now()}`,
          chequeNo: data.chequeNo,
          bankName: selectedLedger?.name || 'Bank',
          payee: data.payee,
          date: data.date,
          amountPaise: data.amountPaise,
          status: 'ISSUED'
        },
        ...prev
      ]);
    }
  };

  const handleUpdateChequeStatus = async (
    id: string,
    status: 'CLEARED' | 'BOUNCED' | 'CANCELLED',
    opts?: { reason?: string; bounceChargesPaise?: number; bankChargesLedgerId?: string; autoReverseVoucher?: boolean }
  ) => {
    try {
      if (status === 'BOUNCED') {
        const res = await bankingService.handleChequeBounce({
          chequeRegisterId: id,
          bounceReason: opts?.reason || 'Bounced',
          bounceChargesPaise: opts?.bounceChargesPaise,
          bankChargesLedgerId: opts?.bankChargesLedgerId,
          autoReverseVoucher: opts?.autoReverseVoucher,
          bounceDate: currentDate
        });
        const notes = [res.reversalVoucherId ? 'reversal posted' : null, res.chargesVoucherId ? 'bounce charges posted' : null].filter(Boolean);
        setStatusBanner(notes.length > 0 ? `Cheque marked bounced (${notes.join(' & ')}).` : 'Cheque marked bounced.');
        if (notes.length > 0) await refreshData();
      } else {
        await bankingService.updateChequeStatus({
          chequeRegisterId: id,
          status: status.toLowerCase() as any,
          clearingDate: status === 'CLEARED' ? currentDate : undefined
        });
      }
    } catch { /* fallback */ }
    setCheques((prev) => prev.map((c) => (c.id === id ? { ...c, status, bounceReason: opts?.reason || c.bounceReason } : c)));
  };

  const handleSavePrintConfig = async (layout: ChequeLayoutCoordinates) => {
    await bankingService.saveChequePrintConfig({ bankLedgerId: selectedLedgerId, bankName: selectedLedger?.name || 'Bank', layout });
    setPrintLayout(layout);
    setStatusBanner(`Saved cheque print layout for ${selectedLedger?.name || 'bank'}.`);
  };

  const handleOpenPaymentAdvice = async (voucherId: string) => {
    const advice = await bankingService.getPaymentAdvice(voucherId);
    setActiveAdvice(advice);
  };

  const handleRegularizePdc = async (voucherId: string) => {
    await bankingService.regularizePdcVoucher(voucherId);
    setStatusBanner('Post-Dated voucher regularized into active books.');
    await Promise.all([loadBankingData(), refreshData()]);
  };

  const handleExportVendorPaymentCsv = async (overrideFormat?: 'STANDARD' | 'HDFC' | 'ICICI' | 'SBI') => {
    const fmt = overrideFormat || bankExportFormat;
    if (overrideFormat) setBankExportFormat(overrideFormat);
    const msg = await downloadVendorNeftCsv(brsRows, ledgers, fmt, selectedLedger?.name || 'NEFT', currentDate);
    setStatusBanner(msg);
  };

  return {
    ledgers, bankLedgers, cashLedgers, currentDate,
    selectedLedgerId, setSelectedLedgerId, selectedLedger,
    loading, cheques, chequeBooks, printLayout, pdcItems, brsRows,
    bankExportFormat, setBankExportFormat, statusBanner, setStatusBanner,
    activeAdvice, setActiveAdvice, fileInputRef,
    bookBalancePaise, unpresentedChequesPaise, uncreditedDepositsPaise, bankStatementBalancePaise,
    handleReconcile, handleUnreconcile, handleStatementCsv,
    handleCreateChequeBook, handleIssueCheque, handleUpdateChequeStatus,
    handleSavePrintConfig, handleOpenPaymentAdvice, handleRegularizePdc, handleExportVendorPaymentCsv
  };
}
