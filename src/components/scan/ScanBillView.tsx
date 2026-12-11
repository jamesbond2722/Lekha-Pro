import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { FileSearch, FileJson, Sparkles, PackagePlus } from 'lucide-react';
import { ScanChatbotFallbackCard } from './ScanChatbotFallbackCard';
import { useApp } from '../../context/AppContext';
import { getDbBridge } from '../../services/dbBridge';
import { buildReviewModel, markConfirmed, type ReviewModel } from '../../../scan-engine/src/review/reviewModel';
import { redactDocument } from '../../../scan-engine/src/fixtures/redact';
import type { CompanyContext, OcrDocument, PurchaseVoucherDraft, ScanInvoice } from '../../../scan-engine/src/core/types';
import {
  analyzeScannedDocument,
  fetchScanHistory,
  markScanPosted,
  saveScanSupplierTemplate,
  saveScanItemAliasMapping,
  listScanItemAliasesMapping,
  textLinesToOcrDocument,
} from '../../services/scanAndVoiceService';
import { ScanDiagnosticsPanel } from './ScanDiagnosticsPanel';
import type { ScanDiagnosticsReport } from './scanDiagnostics';
import {
  splitInvoiceLine,
  mergeInvoiceLineWithAbove,
  addBlankInvoiceLine,
  removeInvoiceLine,
} from './scanLineRowActions';
import { ScanDropZone } from './ScanDropZone';
import { ScanQueueList } from './ScanQueueList';
import { ScanResultPanel } from './ScanResultPanel';
import { ScanDraftAccountingTable } from './ScanDraftAccountingTable';
import { ScanSourcePreview } from './ScanSourcePreview';
import { QuickCreateSupplierModal } from './QuickCreateSupplierModal';
import { runSmartScanChecks } from './scanSmartChecks';
import { validateScannedBill } from './billValidation';
import { isGstEinvoiceJson, parseEinvoiceJsonToScanInvoice } from './einvoiceJsonIntake';
import type { BBox } from '../../../scan-engine/src/core/types';
import { SpreadsheetMapperCard } from './SpreadsheetMapperCard';
import { inspectScanFile } from './scanFileIntake';
import { parseOcrJson } from './parseOcrJson';
import { readBillFile } from './readBillFile';
import { parseCsvMatrix } from './spreadsheetMapper';
import {
  recomputeInvoiceAndDraft,
  updateInvoiceHeader,
  updateInvoiceLineField,
  updateInvoiceTotalRupees,
} from './scanReviewHelpers';
import { isQueueBusy, makeQueueItem, nextWaiting, scanQueueReducer, type ScanQueueItem } from './scanQueue';

const SAMPLE_BILL_TEXT = `TAX INVOICE
Supplier: Sample Supplier A
GSTIN: 27ABCDE1234F1Z0
Invoice No: SGT/26-27/0104
Date: 09-12-2026
Place of Supply: 27 Maharashtra
Description HSN Qty Rate Taxable Amount
PVC Pipe 1inch 3917 10 250.00 2500.00 2950.00
Total Taxable Value 2500.00
CGST @ 9% 225.00
SGST @ 9% 225.00
Grand Total 2950.00
Amount in Words: Rupees Two Thousand Nine Hundred Fifty Only`;

export const ScanBillView: React.FC = () => {
  const { openVoucherModal, openMasterModal, activeCompany, ledgers, stockItems, vouchers, currentDate } = useApp();
  const [rawText, setRawText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<{ file: File; kind: ScanQueueItem['kind'] } | null>(null);
  const [lastDoc, setLastDoc] = useState<OcrDocument | null>(null);
  const [originalInvoice, setOriginalInvoice] = useState<ScanInvoice | null>(null);
  const [invoice, setInvoice] = useState<ScanInvoice | null>(null);
  const [draft, setDraft] = useState<PurchaseVoucherDraft | null>(null);
  const [model, setModel] = useState<ReviewModel | null>(null);
  const [rememberLayout, setRememberLayout] = useState(false);
  const [sheetMapper, setSheetMapper] = useState<{ fileName: string; sheets: Array<{ name: string; headers: string[]; rows: string[][] }> } | null>(null);
  const [pendingPostedMatch, setPendingPostedMatch] = useState<{ scanId: string; refNo: string } | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [scanTab, setScanTab] = useState<'scan' | 'ai_fallback'>('scan');
  const [billMode, setBillMode] = useState<'inventory' | 'expense'>('inventory');
  const [createSupplierOpen, setCreateSupplierOpen] = useState(false);
  const [highlightBox, setHighlightBox] = useState<BBox | null>(null);
  const [diagReport, setDiagReport] = useState<ScanDiagnosticsReport | null>(null);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [queue, dispatch] = useReducer(scanQueueReducer, []);
  const idCounter = useRef(0);
  const startedIds = useRef<Set<string>>(new Set());
  const processRef = useRef<(item: ScanQueueItem) => Promise<void>>(async () => {});

  const localCompanyCtx = useMemo<CompanyContext>(() => ({
    name: activeCompany?.name || 'Company',
    gstin: activeCompany?.gstin || undefined,
    stateCode: activeCompany?.stateCode || (activeCompany?.gstin ? activeCompany.gstin.slice(0, 2) : undefined),
    fyStart: activeCompany?.financialYearStart || '2026-04-01',
    fyEnd: activeCompany?.financialYearEnd || '2027-03-31',
    today: currentDate,
    ledgers: ledgers.map((l) => ({ id: l.id, name: l.name, groupName: l.groupId || 'Sundry Creditors', gstin: l.gstin })),
    items: stockItems.map((si) => ({ id: si.id, name: si.name, hsn: si.hsnCode, gstRateBp: (si.gstRatePercent || 0) * 100 })),
    knownInvoices: [],
    templates: [],
  }), [activeCompany, currentDate, ledgers, stockItems]);

  useEffect(() => {
    fetchScanHistory().then((rows) => setHistory(rows || [])).catch((e) => setError(`Could not load scan history: ${e instanceof Error ? e.message : String(e)}`));
  }, []);

  useEffect(() => {
    if (!pendingPostedMatch) return;
    const saved = vouchers.find(
      (v) =>
        (v.voucherType === 'Purchase' || v.voucherType === 'Debit Note') &&
        !v.isCancelled &&
        (v.referenceNo || '').trim().toLowerCase() === pendingPostedMatch.refNo.trim().toLowerCase()
    );
    if (saved) {
      void markScanPosted(pendingPostedMatch.scanId, saved.id).then(() => fetchScanHistory().then((r) => setHistory(r || [])));
      setPendingPostedMatch(null);
      setNotice(`Linked to saved ${saved.voucherType} #${saved.voucherNumber}.`);
    }
  }, [pendingPostedMatch, vouchers]);

  const validationSummary = useMemo(
    () => (invoice ? validateScannedBill(invoice, localCompanyCtx, { fileHash: lastDoc?.fileHash || '' }) : null),
    [invoice, localCompanyCtx, lastDoc?.fileHash]
  );

  const smartChecks = useMemo(
    () => (invoice ? runSmartScanChecks(invoice, localCompanyCtx, lastDoc?.fileHash || '') : []),
    [invoice, localCompanyCtx, lastDoc?.fileHash]
  );
  const isLowConfidenceNotice = Boolean(notice && /blurry/i.test(notice));

  const applyEditedInvoice = (nextInv: ScanInvoice) => {
    const res = recomputeInvoiceAndDraft(nextInv, localCompanyCtx, lastDoc?.fileHash || '');
    setInvoice(res.invoice);
    setDraft(res.draft);
    setModel(res.model);
  };

  const runAnalysis = async (fileName: string, doc: OcrDocument): Promise<string | null> => {
    setBusy(true);
    setError(null);
    setLastDoc(doc);
    let failure: string | null = null;
    try {
      const res = await analyzeScannedDocument(fileName, doc, currentDate);
      const inv: ScanInvoice | undefined = res?.result?.invoices?.[0];
      const drf: PurchaseVoucherDraft | null = res?.drafts?.[0]?.draft ?? null;
      setActiveScanId(res?.scanId || null);
      if (!inv) {
        failure = res?.result?.issues?.[0]?.message || 'No tax invoice or purchase bill detected in this document.';
        setError(failure);
        setInvoice(null);
        setDraft(null);
        setModel(null);
      } else {
        setOriginalInvoice(inv);
        setInvoice(inv);
        setDraft(drf);
        setModel(buildReviewModel(inv, drf));
      }
      const rows = await fetchScanHistory();
      setHistory(rows || []);
    } catch (e: any) {
      failure = e?.message || String(e);
      setError(failure);
    } finally {
      setBusy(false);
    }
    return failure;
  };

  const processItem = async (item: ScanQueueItem) => {
    const id = item.id;
    setActiveQueueId(id);
    dispatch({ type: 'start', id });
    setActiveFile({ file: item.file, kind: item.kind });
    try {
      if (item.kind === 'spreadsheet') {
        const lower = item.file.name.toLowerCase();
        if (lower.endsWith('.csv')) {
          const parsed = parseCsvMatrix(await item.file.text());
          setSheetMapper({ fileName: item.file.name, sheets: [{ name: 'CSV', ...parsed }] });
        } else {
          const bridge = getDbBridge();
          if (!bridge?.parseXlsxFile) throw new Error('Excel reader is not available.');
          const bytes = new Uint8Array(await item.file.arrayBuffer());
          const wb = await bridge.parseXlsxFile(item.file.name, bytes);
          if (!wb?.success || !wb.sheets?.length) throw new Error(wb?.error || 'Could not read Excel sheets.');
          setSheetMapper({ fileName: item.file.name, sheets: wb.sheets });
        }
        dispatch({ type: 'ready', id });
        return;
      }

      let doc: OcrDocument;
      if (item.kind === 'text' || item.kind === 'json') {
        const text = await item.file.text();
        dispatch({ type: 'progress', id, progress: 50 });
        if (item.kind === 'json') {
          const parsedRaw = JSON.parse(text);
          if (isGstEinvoiceJson(parsedRaw)) {
            const einv = parseEinvoiceJsonToScanInvoice(parsedRaw);
            setOriginalInvoice(einv);
            applyEditedInvoice(einv);
            setNotice('Imported exact GST E-Invoice JSON (L0).');
            dispatch({ type: 'ready', id });
            return;
          }
          doc = parseOcrJson(text);
        } else {
          setRawText(text);
          doc = textLinesToOcrDocument(text, item.file.name);
        }
      } else {
        doc = await readBillFile(
          item.file,
          item.kind,
          (progress) => dispatch({ type: 'progress', id, progress }),
          { onWarning: (warnMsg) => setNotice(warnMsg), onDiagnostics: setDiagReport }
        );
      }
      const failure = await runAnalysis(item.file.name, doc);
      dispatch(failure ? { type: 'fail', id, error: failure } : { type: 'ready', id });
    } catch (e: any) {
      dispatch({ type: 'fail', id, error: e?.message || String(e) });
    }
  };
  processRef.current = processItem;

  useEffect(() => {
    const next = nextWaiting(queue);
    if (!next || isQueueBusy(queue) || startedIds.current.has(next.id)) return;
    startedIds.current.add(next.id);
    void processRef.current(next);
  }, [queue]);

  const addFiles = async (files: File[]) => {
    const items = await Promise.all(
      files.map(async (file) => {
        idCounter.current += 1;
        const id = `scan_file_${idCounter.current}`;
        const { kind, error: problem } = await inspectScanFile(file);
        return makeQueueItem(id, file, kind, problem);
      })
    );
    dispatch({ type: 'add', items });
  };

  const handleOpenPurchaseDraft = async () => {
    if (!invoice || !draft) return;
    if (rememberLayout && originalInvoice) {
      const key = invoice.supplier.gstin.value || invoice.supplier.name.value || '';
      if (key) {
        await saveScanSupplierTemplate(key, originalInvoice, invoice).catch((e) => setNotice(`Could not save supplier layout template: ${e instanceof Error ? e.message : String(e)}`));
      }
    }
    const supLine = draft.ledgerLines.find((l) => l.note === 'supplier' || l.note === 'purchase return');
    const matchedParty = supLine?.ledgerId
      ? ledgers.find((l) => l.id === supLine.ledgerId)
      : ledgers.find((l) => l.name.toLowerCase() === (supLine?.ledgerName || '').toLowerCase());

    const aliases = await listScanItemAliasesMapping(invoice.supplier.gstin.value || undefined).catch(() => []);
    const aliasByNorm = new Map(aliases.map((a) => [a.normalizedText, a]));

    const stockEntries = draft.stockLines.map((sl, idx) => {
      const alias = aliasByNorm.get(sl.itemName.trim().toLowerCase());
      const matchedItem = sl.itemId
        ? stockItems.find((si) => si.id === sl.itemId)
        : (alias?.targetKind === 'stock' ? stockItems.find((si) => si.id === alias.targetId) : undefined)
          || stockItems.find((si) => si.name.toLowerCase() === sl.itemName.toLowerCase());
      if (matchedItem) {
        void saveScanItemAliasMapping({
          supplierGstin: invoice.supplier.gstin.value || '',
          rawText: sl.itemName,
          targetKind: 'stock',
          targetId: matchedItem.id,
          targetName: matchedItem.name,
        }).catch(() => {});
      }
      const ratePct = sl.gstRateBp ? sl.gstRateBp / 100 : 18;
      return {
        id: `scan_se_${idx}`,
        voucherId: '',
        itemId: matchedItem?.id || '',
        itemName: matchedItem?.name || sl.itemName,
        hsnCode: sl.hsn || matchedItem?.hsnCode || '',
        unitSymbol: sl.unit || matchedItem?.unitSymbol || 'PCS',
        qtyMilli: sl.qtyMilli || 1000,
        ratePaise: sl.ratePaise || sl.amountPaise,
        amountPaise: sl.amountPaise,
        gstRatePercent: ratePct,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalPaise: sl.amountPaise,
      };
    });

    if (activeScanId && invoice.invoiceNo.value) {
      setPendingPostedMatch({ scanId: activeScanId, refNo: invoice.invoiceNo.value });
    }

    openVoucherModal(draft.voucherType === 'Debit Note' ? 'Debit Note' : 'Purchase', undefined, {
      partyLedgerId: matchedParty?.id || '',
      referenceNo: invoice.invoiceNo.value || '',
      isInterState: invoice.taxMode === 'inter',
      stockEntries: billMode === 'inventory' ? (stockEntries as any) : [],
    });
  };

  const reopenHistoryItem = (h: any) => {
    const inv: ScanInvoice | undefined = h?.result?.invoices?.[0];
    const drf: PurchaseVoucherDraft | null = h?.drafts?.[0]?.draft ?? null;
    if (!inv) return;
    setActiveScanId(h.id);
    setActiveFile(null);
    setOriginalInvoice(inv);
    setInvoice(inv);
    setDraft(drf);
    setModel(buildReviewModel(inv, drf));
  };

  return (
    <div className="h-full flex flex-col bg-app text-fg overflow-hidden">
      <div className="px-4 py-2.5 bg-surface border-b border-line flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-accent to-info flex items-center justify-center text-accent-fg shadow-sm ring-2 ring-accent/25">
            <FileSearch className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold text-fg">Scan Purchase Bill (Offline AI Review)</h1>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-accent-soft text-accent border border-accent/25">
                <Sparkles className="w-2.5 h-2.5" /> Smart OCR
              </span>
            </div>
            <p className="text-[11px] text-fg-muted">
              Nothing posts automatically. Review every field alongside the original bill before creating a Purchase voucher.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-line bg-app p-0.5 text-xs">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setScanTab('scan')}
              className={`px-2.5 py-1 rounded-md font-medium ${scanTab === 'scan' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
            >
              Scan File / Photo
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setScanTab('ai_fallback')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium ${scanTab === 'ai_fallback' ? 'bg-gradient-to-r from-accent to-info text-accent-fg' : 'text-fg-muted hover:text-fg'}`}
            >
              <Sparkles className="w-3 h-3" /> AI Chatbot Fallback
            </button>
          </div>
          <div className="inline-flex rounded-lg border border-line bg-app p-0.5 text-xs">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setBillMode('inventory')}
              className={`px-2 py-1 rounded-md font-medium ${billMode === 'inventory' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted'}`}
            >
              Inventory Bill
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setBillMode('expense')}
              className={`px-2 py-1 rounded-md font-medium ${billMode === 'expense' ? 'bg-surface text-fg shadow-sm' : 'text-fg-muted'}`}
            >
              Expense / Service
            </button>
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => openMasterModal('stockItem')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-line bg-surface-subtle hover:bg-app text-xs font-medium"
          >
            <PackagePlus className="w-3.5 h-3.5 text-accent" /> + Add Stock Item
          </button>
        {lastDoc && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              const redacted = redactDocument(lastDoc, { seed: 42 });
              void saveTextFileWithPicker({
                suggestedFileName: `redacted-${lastDoc.fileName || 'bill'}.json`,
                content: JSON.stringify(redacted.doc, null, 2),
                category: 'general',
                mimeType: 'application/json',
                title: 'Save Redacted Bill JSON',
                filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
              });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line bg-surface-subtle hover:bg-app text-xs font-medium"
          >
            <FileJson className="w-3.5 h-3.5" /> Export Redacted Fixture
          </button>
        )}
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 p-3 overflow-y-auto">
        <div className="col-span-12 lg:col-span-5 flex flex-col gap-3">
          {scanTab === 'ai_fallback' ? (
            <ScanChatbotFallbackCard
              companyName={activeCompany?.name}
              companyStateCode={localCompanyCtx.stateCode}
              onImportInvoice={(inv) => {
                setOriginalInvoice(inv);
                applyEditedInvoice(inv);
                setNotice('Imported AI Chatbot JSON bill. Review fields on the right and click Open Purchase Voucher.');
              }}
            />
          ) : (
            <>
              <ScanDropZone onFiles={addFiles} />
              <ScanQueueList
                items={queue}
                activeId={activeQueueId}
                onSelect={(id) => {
                  setActiveQueueId(id);
                  const found = queue.find((q) => q.id === id);
                  if (found) setActiveFile({ file: found.file, kind: found.kind });
                }}
                onRemove={(id) => dispatch({ type: 'remove', id })}
              />
              <ScanDiagnosticsPanel report={diagReport} />
            </>
          )}

          {sheetMapper && (
            <SpreadsheetMapperCard
              fileName={sheetMapper.fileName}
              sheets={sheetMapper.sheets}
              companyStateCode={localCompanyCtx.stateCode}
              defaultDateIso={currentDate}
              onBuildInvoice={(inv) => {
                setSheetMapper(null);
                setOriginalInvoice(inv);
                applyEditedInvoice(inv);
              }}
              onCancel={() => setSheetMapper(null)}
            />
          )}

          <ScanSourcePreview
            file={activeFile?.file ?? null}
            kind={activeFile?.kind ?? null}
            highlightBox={highlightBox}
            pageWidth={lastDoc?.pages?.[0]?.width}
            pageHeight={lastDoc?.pages?.[0]?.height}
          />
          {isLowConfidenceNotice && (
            <div className="p-2.5 rounded-lg border border-warning/40 bg-warning/10 text-warning text-xs space-y-1">
              <div className="font-semibold">Mobile Photo Tips</div>
              <div>Hold phone straight above the bill, use bright even light without shadows, and keep all four corners inside the frame.</div>
            </div>
          )}
          {smartChecks.length > 0 && (
            <div className="bg-surface border border-line rounded-lg p-2.5 space-y-1.5 text-xs">
              <div className="font-semibold text-fg">Smart Bill Checks ({smartChecks.length})</div>
              {smartChecks.map((chk) => (
                <div
                  key={chk.id}
                  onMouseEnter={() => chk.where && setHighlightBox(chk.where)}
                  className="p-2 rounded border border-line bg-app flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-fg">{chk.title}</div>
                    <div className="text-[11px] text-fg-muted">{chk.detail}</div>
                  </div>
                  {chk.applyFix && invoice && (
                    <button
                      type="button"
                      onClick={() => applyEditedInvoice(chk.applyFix!(invoice))}
                      className="px-2.5 py-1 rounded bg-accent text-accent-fg font-semibold shrink-0"
                    >
                      {chk.fixLabel || 'Fix'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <details className="bg-surface border border-line rounded-lg p-2.5 text-xs">
            <summary className="cursor-pointer font-medium text-fg-muted">Paste text or try a sample bill</summary>
            <div className="mt-2 space-y-2">
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste purchase bill text lines here..."
                className="w-full rounded border border-line bg-app p-2 text-xs font-mono"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy || !rawText.trim()}
                  onClick={() => runAnalysis('pasted-bill.txt', textLinesToOcrDocument(rawText, 'pasted-bill.txt'))}
                  className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
                >
                  {busy ? 'Analyzing...' : 'Analyze Text'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_BILL_TEXT);
                    void runAnalysis('sample-gst-bill.txt', textLinesToOcrDocument(SAMPLE_BILL_TEXT, 'sample-gst-bill.txt'));
                  }}
                  className="text-accent hover:underline"
                >
                  Try a sample
                </button>
              </div>
            </div>
          </details>

          {history.length > 0 && (
            <div className="bg-surface border border-line rounded-lg p-2.5">
              <div className="text-xs font-semibold mb-1">Recent Scanned Bills ({history.length})</div>
              <div className="space-y-1 max-h-36 overflow-y-auto text-xs">
                {history.slice(0, 8).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => reopenHistoryItem(h)}
                    className="w-full flex items-center justify-between py-1 px-1.5 rounded hover:bg-surface-subtle border-b border-line last:border-0 text-left"
                  >
                    <span className="truncate font-medium">{h.fileName}</span>
                    <span className="px-1.5 py-0.5 rounded bg-surface-subtle text-[10px] font-mono shrink-0">{h.status}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="col-span-12 lg:col-span-7">
          <ScanResultPanel
            notice={notice}
            error={error}
            model={model}
            validationSummary={validationSummary}
            invoice={invoice}
            draft={draft}
            rememberLayout={rememberLayout}
            onToggleRememberLayout={setRememberLayout}
            onEditHeader={(f, v) => invoice && applyEditedInvoice(updateInvoiceHeader(invoice, f, v))}
            onEditTotal={(f, v) => invoice && applyEditedInvoice(updateInvoiceTotalRupees(invoice, f, v))}
            onEditLine={(ln, f, v) => invoice && applyEditedInvoice(updateInvoiceLineField(invoice, ln, f, v))}
            onSplitLine={(ln) => invoice && applyEditedInvoice(splitInvoiceLine(invoice, ln))}
            onMergeLineUp={(ln) => invoice && applyEditedInvoice(mergeInvoiceLineWithAbove(invoice, ln))}
            onAddLine={() => invoice && applyEditedInvoice(addBlankInvoiceLine(invoice))}
            onRemoveLine={(ln) => invoice && applyEditedInvoice(removeInvoiceLine(invoice, ln))}
            onSelectSupplierLedger={(_ledgerId, ledgerName) => {
              if (!invoice) return;
              applyEditedInvoice(updateInvoiceHeader(invoice, 'supplierName', ledgerName));
            }}
            onFocusBox={setHighlightBox}
            onConfirmItem={(id) => setModel((m) => (m ? markConfirmed(m, id) : m))}
            onCreateSupplier={() => setCreateSupplierOpen(true)}
            onOpenDraft={() => void handleOpenPurchaseDraft()}
          />
        </div>
      </div>
      {invoice && (
        <QuickCreateSupplierModal
          isOpen={createSupplierOpen}
          initialName={invoice.supplier.name.value || ''}
          initialGstin={invoice.supplier.gstin.value || ''}
          initialStateCode={invoice.supplier.stateCode.value || ''}
          onClose={() => setCreateSupplierOpen(false)}
          onCreated={(_id, createdName) => {
            applyEditedInvoice(updateInvoiceHeader(invoice, 'supplierName', createdName));
            setNotice(`Created supplier ledger "${createdName}".`);
          }}
        />
      )}
    </div>
  );
};
