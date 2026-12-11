import React from 'react';
import type { Company, Voucher } from '../../types';
import { getCompanyDisplayName } from '../../utils/companyDisplay';
import type { VoucherPrintMeta } from './printDocumentConfig';
import type { IndexedStockLine } from './InvoiceItemsTable';
import type { InvoicePrintOptions } from './invoiceOutputConfig';
import { getInvoiceBannerClass, getInvoicePageClass, type InvoiceTemplateStyle } from './invoiceTemplateStyles';
import { InvoicePartyAndMetaHeader } from './InvoicePartyAndMetaHeader';
import { InvoiceItemsTable } from './InvoiceItemsTable';
import { InvoiceHsnSummary } from './InvoiceHsnSummary';
import { InvoiceTotalsFooter } from './InvoiceTotalsFooter';
import { useTranslation } from '../../i18n/LanguageContext';

interface TaxInvoicePageSheetProps {
  vch: Voucher;
  meta: VoucherPrintMeta;
  activeCompany?: Company | null;
  copyLabel: string;
  taxInvoiceHeading: string;
  buyerHeading: string;
  pageLines: IndexedStockLine[];
  ledgerLines: Voucher['entries'];
  hasStockRows: boolean;
  hasAnyDiscount: boolean;
  pageNo: number;
  totalPages: number;
  currentPage: number;
  templateStyle: InvoiceTemplateStyle;
  printOptions: InvoicePrintOptions;
  upiUri: string;
  previousBalancePaise: number | null;
}

export const TaxInvoicePageSheet: React.FC<TaxInvoicePageSheetProps> = ({
  vch,
  meta,
  activeCompany,
  copyLabel,
  taxInvoiceHeading,
  buyerHeading,
  pageLines,
  ledgerLines,
  hasStockRows,
  hasAnyDiscount,
  pageNo,
  totalPages,
  currentPage,
  templateStyle,
  printOptions,
  upiUri,
  previousBalancePaise
}) => {
  const { t } = useTranslation();
  const isLastPage = pageNo === totalPages;
  const pageSize = printOptions.pageSize || 'a4_standard';
  const cleanCompanyName = getCompanyDisplayName(activeCompany);

  return (
    <div
      data-testid={`invoice-a4-page-${pageNo}`}
      data-invoice-template={templateStyle}
      data-page-size={pageSize}
      className={`${getInvoicePageClass(templateStyle, pageSize)} ${
        pageNo === currentPage ? 'block' : 'hidden print:block print:mt-4'
      }`}
    >
      <div className={getInvoiceBannerClass(templateStyle)}>
        <span>{cleanCompanyName}</span>
        <span>Page: {pageNo} of {totalPages}</span>
      </div>

      <InvoicePartyAndMetaHeader
        vch={vch}
        meta={meta}
        activeCompany={activeCompany}
        copyLabel={copyLabel}
        taxInvoiceHeading={taxInvoiceHeading}
        buyerHeading={buyerHeading}
        showConsigneeOverride={pageSize === 'a4_compact' ? false : printOptions.showConsignee}
        showEmptyDispatchBoxes={pageSize === 'a4_compact' ? false : printOptions.showEmptyDispatchBoxes}
      />

      <InvoiceItemsTable
        vch={vch}
        indexedLines={pageLines}
        ledgerLines={ledgerLines}
        hasStockRows={hasStockRows}
        hasAnyDiscount={hasAnyDiscount}
        showTaxRateColumns={printOptions.showTaxRateColumns}
        showTotalsAndTaxes={isLastPage}
        continuedNextPage={!isLastPage}
      />

      {isLastPage && (
        <>
          {printOptions.showHsnSummary && <InvoiceHsnSummary voucher={vch} />}

          <InvoiceTotalsFooter
            vch={vch}
            showBankDetails={meta.kind === 'taxInvoice' && printOptions.showBankAndQr}
            activeCompany={activeCompany}
            upiUri={upiUri}
            previousBalancePaise={previousBalancePaise}
          />

          {printOptions.showDeclarationAndSignatory && (
            <div
              data-testid="invoice-declaration-signatory"
              className="flex justify-between items-end pt-3 text-xs border-t border-black/25"
            >
              <div>
                <p><strong>Declaration:</strong> We declare that this invoice shows the actual price of the goods</p>
                <p>described and that all particulars are true and correct.</p>
              </div>
              <div className="text-center font-bold">
                <div>for {cleanCompanyName}</div>
                <div className="h-9" />
                <div className="border-t border-black pt-1">{t('invAuthSignatory')}</div>
              </div>
            </div>
          )}

          <div className="text-center text-[10px] text-black/70 pt-1">
            This is a Computer Generated Invoice
          </div>
        </>
      )}
    </div>
  );
};
