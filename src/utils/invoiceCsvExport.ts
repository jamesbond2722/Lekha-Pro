import { exportToCsv } from '../services/exportService';
import type { Company, Voucher } from '../types';
import { formatDateToDisplay, formatQty, parseQty } from './formatters';
import type { InvoicePrintOptions } from '../components/print/invoiceOutputConfig';
import { openCustomExportStudio } from './customExportEngine';

function buildVoucherTablePayload(vch: Voucher, activeCompany?: Company | null) {
  const hasStock = Boolean(vch.stockEntries && vch.stockEntries.length > 0);
  if (hasStock && vch.stockEntries) {
    const headers = [
      'Sl',
      'Item Description',
      'HSN/SAC',
      'Qty',
      'Rate (Rs)',
      'Taxable (Rs)',
      'GST %',
      'Tax (Rs)',
      'Total (Rs)'
    ];
    const rows: (string | number)[][] = vch.stockEntries.map((se, idx) => [
      idx + 1,
      se.itemName,
      se.hsnCode || '-',
      `${formatQty(se.qtyMilli ?? parseQty(se.qty || 0))} ${se.unitSymbol || 'PCS'}`,
      (se.ratePaise / 100).toFixed(2),
      (se.amountPaise / 100).toFixed(2),
      `${se.gstRatePercent || 0}%`,
      (((se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0)) / 100).toFixed(2),
      (se.totalPaise / 100).toFixed(2)
    ]);
    rows.push(['TOTAL', '', '', '', '', (vch.subtotalPaise / 100).toFixed(2), '', '', (vch.totalAmountPaise / 100).toFixed(2)]);
    return {
      reportKey: `voucher_${vch.voucherType}`,
      title: `${vch.voucherType} #${vch.voucherNumber}`,
      filename: `${vch.voucherType}_${vch.voucherNumber}_${vch.date}.csv`,
      headers,
      rows,
      companyName: activeCompany?.name,
      gstin: activeCompany?.gstin,
      periodLabel: formatDateToDisplay(vch.date)
    };
  }

  const headers = ['#', 'Dr/Cr', 'Particulars', 'Debit (Rs)', 'Credit (Rs)'];
  const rows: (string | number)[][] = (vch.entries || []).map((e, idx) => [
    idx + 1,
    e.type,
    e.ledgerName,
    e.type === 'Dr' ? (e.amountPaise / 100).toFixed(2) : '0.00',
    e.type === 'Cr' ? (e.amountPaise / 100).toFixed(2) : '0.00'
  ]);
  rows.push(['TOTAL', '', '', (vch.totalAmountPaise / 100).toFixed(2), (vch.totalAmountPaise / 100).toFixed(2)]);
  return {
    reportKey: `voucher_${vch.voucherType}`,
    title: `${vch.voucherType} #${vch.voucherNumber}`,
    filename: `${vch.voucherType}_${vch.voucherNumber}_${vch.date}.csv`,
    headers,
    rows,
    companyName: activeCompany?.name,
    gstin: activeCompany?.gstin,
    periodLabel: formatDateToDisplay(vch.date)
  };
}

/**
 * Opens the Custom Export Studio pre-loaded with invoice/voucher lines when mounted,
 * or exports structured UTF-8 CSV directly when called outside the full app shell.
 */
export function openVoucherExportStudio(
  vch: Voucher,
  options: InvoicePrintOptions,
  activeCompany?: Company | null,
  onPrint?: () => void
): void {
  const payload = buildVoucherTablePayload(vch, activeCompany);
  if (openCustomExportStudio({ ...payload, onPrint })) {
    return;
  }
  exportVoucherAsCsv(vch, options, activeCompany);
}

/**
 * Direct UTF-8 CSV export matching the active F12 print column options.
 */
export function exportVoucherAsCsv(
  vch: Voucher,
  options: InvoicePrintOptions,
  activeCompany?: Company | null
): void {
  const hasStock = Boolean(vch.stockEntries && vch.stockEntries.length > 0);
  if (hasStock && vch.stockEntries) {
    const columns = [
      { key: 'sl', label: 'Sl', type: 'number' as const },
      { key: 'itemName', label: 'Item Description', type: 'text' as const },
      ...(options.showTaxRateColumns ? [{ key: 'hsnCode', label: 'HSN/SAC', type: 'text' as const }] : []),
      { key: 'qty', label: 'Qty', type: 'text' as const },
      { key: 'ratePaise', label: 'Rate (Rs)', type: 'money' as const },
      { key: 'amountPaise', label: 'Taxable (Rs)', type: 'money' as const },
      ...(options.showTaxRateColumns
        ? [
            { key: 'gstRate', label: 'GST %', type: 'text' as const },
            { key: 'taxPaise', label: 'Tax (Rs)', type: 'money' as const }
          ]
        : []),
      { key: 'totalPaise', label: 'Total (Rs)', type: 'money' as const, total: true }
    ];

    const rows = vch.stockEntries.map((se, idx) => ({
      sl: idx + 1,
      itemName: se.itemName,
      hsnCode: se.hsnCode || '-',
      qty: `${formatQty(se.qtyMilli ?? parseQty(se.qty || 0))} ${se.unitSymbol || 'PCS'}`,
      ratePaise: se.ratePaise,
      amountPaise: se.amountPaise,
      gstRate: `${se.gstRatePercent || 0}%`,
      taxPaise: (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0),
      totalPaise: se.totalPaise
    }));

    exportToCsv({
      reportId: `voucher_${vch.voucherType}_${vch.voucherNumber}`,
      title: `${vch.voucherType}_${vch.voucherNumber}`,
      columns,
      rows,
      totals: { totalPaise: vch.totalAmountPaise },
      companyName: activeCompany?.name,
      periodLabel: formatDateToDisplay(vch.date)
    });
    return;
  }

  exportToCsv({
    reportId: `voucher_${vch.voucherType}_${vch.voucherNumber}`,
    title: `${vch.voucherType}_${vch.voucherNumber}`,
    columns: [
      { key: 'sl', label: '#', type: 'number' },
      { key: 'type', label: 'Dr/Cr', type: 'text' },
      { key: 'ledgerName', label: 'Particulars', type: 'text' },
      { key: 'drPaise', label: 'Debit (Rs)', type: 'money', total: true },
      { key: 'crPaise', label: 'Credit (Rs)', type: 'money', total: true }
    ],
    rows: (vch.entries || []).map((e, idx) => ({
      sl: idx + 1,
      type: e.type,
      ledgerName: e.ledgerName,
      drPaise: e.type === 'Dr' ? e.amountPaise : 0,
      crPaise: e.type === 'Cr' ? e.amountPaise : 0
    })),
    totals: { drPaise: vch.totalAmountPaise, crPaise: vch.totalAmountPaise },
    companyName: activeCompany?.name,
    periodLabel: formatDateToDisplay(vch.date)
  });
}
