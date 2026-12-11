export interface WorkedPluginExample {
  title: string;
  request: string;
  manifest: Record<string, unknown>;
}

export const WORKED_PLUGIN_EXAMPLES: WorkedPluginExample[] = [
  {
    title: 'Month-wise Sales by Customer',
    request: 'Show total sales per customer grouped by month',
    manifest: {
      schemaVersion: '1.1',
      name: 'Month-wise Sales by Customer',
      version: '1.0.0',
      description: 'Monthly taxable and total sales per customer',
      whatItDoes: 'Groups posted Sales vouchers by month and customer name.',
      dataItReads: 'Sales vouchers and customer ledger names',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT SUBSTR(v.date, 1, 7) AS month, COALESCE(l.name, 'Cash Sales') AS customer, COUNT(*) AS bills, SUM(v.subtotal_paise) AS taxable_paise, SUM(v.total_paise) AS total_paise FROM vouchers v LEFT JOIN ledgers l ON l.id = v.party_ledger_id WHERE v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0 GROUP BY SUBSTR(v.date, 1, 7), customer ORDER BY month DESC, total_paise DESC",
        columns: [
          { key: 'month', label: 'Month', align: 'left', format: 'text' },
          { key: 'customer', label: 'Customer', align: 'left', format: 'text' },
          { key: 'bills', label: 'Bills', align: 'right', format: 'number' },
          { key: 'taxable_paise', label: 'Taxable', align: 'right', format: 'paise' },
          { key: 'total_paise', label: 'Total', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    title: 'Items Below Reorder Level',
    request: 'List stock items whose current stock is below reorder level',
    manifest: {
      schemaVersion: '1.1',
      name: 'Items Below Reorder Level',
      version: '1.0.0',
      description: 'Highlights items that need reordering',
      whatItDoes: 'Compares closing stock in milli-units against each item reorder level.',
      dataItReads: 'Stock items and stock movements',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT si.name AS item_name, si.hsn_code AS hsn, (si.opening_qty_milli + COALESCE((SELECT SUM(CASE WHEN v.voucher_type IN ('Purchase','Credit Note') THEN sm.qty_milli WHEN v.voucher_type IN ('Sales','Debit Note') THEN -sm.qty_milli ELSE 0 END) FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id WHERE sm.item_id = si.id AND v.is_cancelled = 0 AND v.is_optional = 0), 0)) AS closing_milli, si.reorder_level_milli AS reorder_milli FROM stock_items si WHERE si.is_active = 1 AND si.reorder_level_milli > 0 AND (si.opening_qty_milli + COALESCE((SELECT SUM(CASE WHEN v.voucher_type IN ('Purchase','Credit Note') THEN sm.qty_milli WHEN v.voucher_type IN ('Sales','Debit Note') THEN -sm.qty_milli ELSE 0 END) FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id WHERE sm.item_id = si.id AND v.is_cancelled = 0 AND v.is_optional = 0), 0)) < si.reorder_level_milli ORDER BY closing_milli ASC",
        columns: [
          { key: 'item_name', label: 'Item Name', align: 'left', format: 'text' },
          { key: 'hsn', label: 'HSN', align: 'left', format: 'text' },
          { key: 'closing_milli', label: 'Closing Qty (x1000)', align: 'right', format: 'number' },
          { key: 'reorder_milli', label: 'Reorder Level (x1000)', align: 'right', format: 'number' },
        ],
      },
    },
  },
  {
    title: 'GST Rate-wise Sales Summary',
    request: 'Summarize outward sales grouped by GST slab percentage',
    manifest: {
      schemaVersion: '1.1',
      name: 'GST Rate-wise Sales Summary',
      version: '1.0.0',
      description: 'Taxable value and tax collected per GST slab',
      whatItDoes: 'Aggregates posted Sales item lines by GST percentage.',
      dataItReads: 'Sales vouchers and stock movements',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT sm.gst_rate_percent AS gst_pct, SUM(sm.amount_paise) AS taxable_paise FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id WHERE v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0 GROUP BY sm.gst_rate_percent ORDER BY gst_pct ASC",
        columns: [
          { key: 'gst_pct', label: 'GST %', align: 'right', format: 'number' },
          { key: 'taxable_paise', label: 'Taxable Value', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    title: 'Discount Watch Voucher Rule',
    request: 'Warn when any Sales invoice has a line discount over 10%',
    manifest: {
      schemaVersion: '1.1',
      name: 'Discount Watch (>10%)',
      version: '1.0.0',
      description: 'Alerts when a sales line discount exceeds 10%',
      whatItDoes: 'Checks Sales vouchers before saving and warns if discount exceeds 10%.',
      dataItReads: 'Current Sales voucher draft fields only',
      capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Sales'],
        conditions: { op: '>', field: 'maxDiscountPercent', value: 10 },
        actions: [{ kind: 'warn', message: 'Discount exceeds 10% on one or more items. Please confirm approval.' }],
      },
    },
  },
];

export function formatWorkedExamplesMarkdown(): string {
  const lines: string[] = ['## Worked Examples', ''];
  for (const ex of WORKED_PLUGIN_EXAMPLES) {
    lines.push(`### Example: ${ex.title}`);
    lines.push(`User request: "${ex.request}"`);
    lines.push('```json');
    lines.push(JSON.stringify(ex.manifest, null, 2));
    lines.push('```');
    lines.push('');
  }
  return lines.join('\n');
}
