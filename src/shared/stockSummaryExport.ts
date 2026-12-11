import { formatQty } from '../utils/formatters';
import { exportToCsv } from '../services/tallyXml';
import type { StockSummaryTableRow } from '../components/reports/StockSummaryTable';

export function exportStockSummaryCsv(
  companyName: string | undefined,
  filteredSummary: StockSummaryTableRow[],
  totals: {
    totalOpeningValuePaise: number;
    totalInwardValuePaise: number;
    totalOutwardValuePaise: number;
    totalClosingValuePaise: number;
  }
): void {
  const headers = [
    'Item Name',
    'HSN Code',
    'Unit',
    'Opening Qty',
    'Opening Value (Rs)',
    'Inward Qty',
    'Inward Value (Rs)',
    'Outward Qty',
    'Outward Value (Rs)',
    'Closing Qty',
    'Avg Rate (Rs)',
    'Closing Value (Rs)'
  ];
  const rows = filteredSummary.map((item) => [
    item.name,
    item.hsnCode,
    item.unitSymbol,
    formatQty(item.openingQtyMilli),
    (item.openingValuePaise / 100).toFixed(2),
    formatQty(item.inwardQtyMilli),
    (item.inwardValuePaise / 100).toFixed(2),
    formatQty(item.outwardQtyMilli),
    (item.outwardValuePaise / 100).toFixed(2),
    formatQty(item.closingQtyMilli),
    (item.avgRatePaise / 100).toFixed(2),
    (item.closingValuePaise / 100).toFixed(2)
  ]);
  rows.push([
    `TOTAL (${filteredSummary.length} items)`,
    '',
    '',
    '',
    (totals.totalOpeningValuePaise / 100).toFixed(2),
    '',
    (totals.totalInwardValuePaise / 100).toFixed(2),
    '',
    (totals.totalOutwardValuePaise / 100).toFixed(2),
    '',
    '',
    (totals.totalClosingValuePaise / 100).toFixed(2)
  ]);
  exportToCsv(`StockSummary_${companyName || 'Company'}.csv`, headers, rows);
}
