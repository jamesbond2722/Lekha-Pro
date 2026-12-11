import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ModalShell } from '../common/ModalShell';
import { getVoucherPrintMeta } from './printDocumentConfig';
import {
  dispatchInvoiceEmailShare,
  dispatchInvoiceWhatsAppShare,
  ITEMS_PER_A4_PAGE,
  paginateVoucherStockLines,
  ZOOM_SCALE
} from './invoiceTemplateStyles';
import { TaxInvoicePageSheet } from './TaxInvoicePageSheet';
import { AccountingVoucherBody } from './AccountingVoucherBody';
import { useInvoiceUpiUri } from './InvoiceHsnSummary';
import { PreviewZoom, PrintPreviewToolbar } from './PrintPreviewToolbar';
import { PrintConfigPanel } from './PrintConfigPanel';
import { TaxInvoiceControlsBar } from './TaxInvoiceControlsBar';
import {
  computePartyPreviousBalancePaise,
  getPresetOptions,
  loadInvoicePrintPrefs,
  saveInvoicePrintPrefs,
  type InvoicePrintOptions
} from './invoiceOutputConfig';
import { openVoucherExportStudio } from '../../utils/invoiceCsvExport';
import { saveVoucherAsPdf } from '../../utils/invoicePdfHelper';
import { getMissingIrnPolicyState } from './einvoicePrintPolicy';
import { useTranslation } from '../../i18n/LanguageContext';

export { ITEMS_PER_A4_PAGE };

export const TaxInvoicePrint: React.FC = () => {
  const {
    printVoucher,
    setPrintVoucher,
    printMode,
    setPrintMode,
    activeCompany,
    pluginSettings,
    ledgers = [],
    vouchers = []
  } = useApp();
  const { t, language, displayMode } = useTranslation();
  const [copyLabel, setCopyLabel] = useState('Original for Recipient');
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState<PreviewZoom>('fit');
  const [showCustomize, setShowCustomize] = useState(false);
  const [savingPdf, setSavingPdf] = useState(false);
  const [pdfToast, setPdfToast] = useState<{ message: string; filePath?: string } | null>(null);
  const [printOptions, setPrintOptions] = useState<InvoicePrintOptions>(() =>
    getPresetOptions('standard_gst', pluginSettings)
  );

  const isOpen = Boolean(printVoucher && printMode === 'taxInvoice');
  const upiUri = useInvoiceUpiUri(isOpen, printVoucher, activeCompany, pluginSettings);
  const templateStyle = printOptions.templateStyle || 'classic_gst';
  const settingsRef = useRef(pluginSettings);
  settingsRef.current = pluginSettings;

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setShowCustomize(false);
    setPdfToast(null);
    setCurrentPage(1);
    void loadInvoicePrintPrefs(settingsRef.current).then((loaded) => {
      if (active) setPrintOptions(loaded);
    });
    return () => {
      active = false;
    };
  }, [isOpen, printVoucher?.id]);

  const stockPages = useMemo(
    () => paginateVoucherStockLines(printVoucher?.stockEntries, printOptions.pageSize || 'a4_standard'),
    [printVoucher?.stockEntries, printOptions.pageSize]
  );

  const totalPages = printVoucher && getVoucherPrintMeta(printVoucher).kind === 'accounting' ? 1 : stockPages.length;

  const irnPolicy = getMissingIrnPolicyState(printVoucher, activeCompany, pluginSettings, printOptions.irnMissingPrintMode);

  const handlePrint = () => {
    if (irnPolicy === 'BLOCK') {
      setPdfToast({ message: 'Printing blocked: IRN is missing on a mandatory e-Invoice (Mode = BLOCK).' });
      return;
    }
    window.print();
  };

  const handleSavePdf = async () => {
    if (!printVoucher) return;
    if (irnPolicy === 'BLOCK') {
      setPdfToast({ message: 'PDF export blocked: IRN is missing on a mandatory e-Invoice (Mode = BLOCK).' });
      return;
    }
    setSavingPdf(true);
    setPdfToast(null);
    try {
      const pdfSize = printOptions.pageSize === 'a5' ? 'A5' : 'A4';
      const res = await saveVoucherAsPdf(printVoucher, pdfSize);
      if (res.statusMessage) setPdfToast({ message: res.statusMessage, filePath: res.filePath });
    } catch (err: any) {
      setPdfToast({ message: err?.message || 'PDF export failed' });
    } finally {
      setSavingPdf(false);
    }
  };

  const updatePrintOptions = (next: InvoicePrintOptions) => {
    setPrintOptions(next);
    void saveInvoicePrintPrefs(next);
  };

  const keyHandlers = useMemo(
    () => ({
      F12: (e: KeyboardEvent) => {
        e.preventDefault();
        setShowCustomize((prev) => !prev);
        return true;
      },
      PageUp: (e: KeyboardEvent) => {
        e.preventDefault();
        setCurrentPage((p) => Math.max(1, p - 1));
        return true;
      },
      PageDown: (e: KeyboardEvent) => {
        e.preventDefault();
        setCurrentPage((p) => Math.min(totalPages, p + 1));
        return true;
      },
      Home: (e: KeyboardEvent) => {
        e.preventDefault();
        setCurrentPage(1);
        return true;
      },
      End: (e: KeyboardEvent) => {
        e.preventDefault();
        setCurrentPage(totalPages);
        return true;
      }
    }),
    [totalPages]
  );

  if (!isOpen || !printVoucher) return null;

  const vch = printVoucher;
  const meta = getVoucherPrintMeta(vch);
  const hasStockRows = Boolean(vch.stockEntries && vch.stockEntries.length > 0);
  const hasAnyDiscount = Boolean(vch.stockEntries?.some((s) => (s.discountPercent || 0) > 0));
  const ledgerLines = vch.entries.filter((e) =>
    meta.kind === 'purchase' || vch.voucherType === 'Credit Note' ? e.type === 'Dr' : e.type === 'Cr'
  );
  const previousBalancePaise = printOptions.showPreviousBalance
    ? computePartyPreviousBalancePaise(vch, ledgers, vouchers)
    : null;
  const useRegionalHeading = language !== 'en' && displayMode !== 'english' && meta.kind === 'taxInvoice';
  const taxInvoiceHeading = useRegionalHeading ? t('invTaxInvoice') : meta.heading;
  const buyerHeading = useRegionalHeading ? t('invBuyer') : meta.partyLabel;

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={() => (showCustomize ? setShowCustomize(false) : setPrintVoucher(null))}
      onConfirm={handlePrint}
      ariaLabel={taxInvoiceHeading}
      maxWidthClass="max-w-4xl"
      overlayClassName="overflow-y-auto print:static print:inset-auto print:block print:overflow-visible print:p-0 print:bg-white"
      panelClassName="max-h-[92vh] print:max-h-none print:max-w-none print:w-full print:block print:overflow-visible print:border-0 print:shadow-none print:rounded-none"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden print:block print:overflow-visible"
      keyHandlers={keyHandlers}
    >
      <TaxInvoiceControlsBar
          vch={vch}
          meta={meta}
          copyLabel={copyLabel}
          onCopyLabelChange={setCopyLabel}
          pageSize={printOptions.pageSize || 'a4_standard'}
          onPageSizeChange={(nextSize) => {
            if (nextSize === 'thermal_80mm') {
              setPrintMode('thermal');
              return;
            }
            setCurrentPage(1);
            updatePrintOptions({ ...printOptions, pageSize: nextSize });
          }}
          showCustomize={showCustomize}
          onToggleCustomize={() => setShowCustomize((prev) => !prev)}
          pluginSettings={pluginSettings}
          savingPdf={savingPdf}
          pdfToast={pdfToast}
          onPrint={handlePrint}
          onSavePdf={() => { void handleSavePdf(); }}
          onExportCsv={() => openVoucherExportStudio(vch, printOptions, activeCompany, handlePrint)}
          onSwitchThermal={meta.supportsThermal ? () => setPrintMode('thermal') : undefined}
          onWhatsAppShare={() => dispatchInvoiceWhatsAppShare(vch, activeCompany, ledgers, upiUri)}
          onEmailShare={() => dispatchInvoiceEmailShare(vch, activeCompany, ledgers, upiUri)}
          onClose={() => setPrintVoucher(null)}
        />

        {showCustomize && (
          <PrintConfigPanel
            options={printOptions}
            isStockDocument={meta.kind !== 'accounting'}
            pluginSettings={pluginSettings}
            onChange={updatePrintOptions}
            onClose={() => setShowCustomize(false)}
          />
        )}

        {irnPolicy === 'WARN' && (
          <div data-testid="einvoice-irn-warn-banner" className="px-4 py-1.5 bg-app border-b border-line text-xs text-warning font-semibold">
            Warning: IRN pending on mandatory e-Invoice. Switch to BLOCK in Configure → Printing to prevent final print/PDF.
          </div>
        )}
        {irnPolicy === 'BLOCK' && (
          <div data-testid="einvoice-irn-block-banner" className="px-4 py-1.5 bg-app border-b border-danger/40 text-xs text-danger font-semibold">
            Blocked: IRN is missing on a mandatory e-Invoice and print mode is set to BLOCK.
          </div>
        )}

        {meta.kind !== 'accounting' && (
          <PrintPreviewToolbar
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            zoom={zoom}
            onZoomChange={setZoom}
          />
        )}

        {meta.kind === 'accounting' ? (
          <AccountingVoucherBody
            voucher={vch}
            meta={meta}
            company={activeCompany}
            showDeclarationAndSignatory={printOptions.showDeclarationAndSignatory}
            previousBalancePaise={previousBalancePaise}
          />
        ) : (
          <div id="print-area" className="p-6 overflow-auto print:overflow-visible print:p-0 font-sans text-xs bg-app print:bg-white text-black">
            {printOptions.pageSize === 'a5' && (
              <style>{`@media print { @page { size: A5 portrait; margin: 6mm; } }`}</style>
            )}
            <div style={{ width: ZOOM_SCALE[zoom], marginInline: 'auto' }} className="space-y-6 print:!w-full print:space-y-0">
              {stockPages.map((pageLines, pageIdx) => (
                <TaxInvoicePageSheet
                  key={pageIdx + 1}
                  vch={vch}
                  meta={meta}
                  activeCompany={activeCompany}
                  copyLabel={copyLabel}
                  taxInvoiceHeading={taxInvoiceHeading}
                  buyerHeading={buyerHeading}
                  pageLines={pageLines}
                  ledgerLines={ledgerLines}
                  hasStockRows={hasStockRows}
                  hasAnyDiscount={hasAnyDiscount}
                  pageNo={pageIdx + 1}
                  totalPages={totalPages}
                  currentPage={currentPage}
                  templateStyle={templateStyle}
                  printOptions={printOptions}
                  upiUri={upiUri || ''}
                  previousBalancePaise={previousBalancePaise}
                />
              ))}
            </div>
          </div>
        )}
    </ModalShell>
  );
};
