import type { PluginManifest } from './pluginTypes';

export interface StarterPluginEntry {
  id: string;
  category: 'Reports' | 'Reminders & GST' | 'Rules & Templates';
  manifest: PluginManifest;
}

export const STARTER_PLUGIN_LIBRARY: StarterPluginEntry[] = [
  {
    id: 'starter_party_aging',
    category: 'Reports',
    manifest: {
      schemaVersion: '1.1',
      name: 'Party-wise Outstanding Aging',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Lists active customers and suppliers with their current debit/credit balance.',
      whatItDoes: 'Calculates net closing balance per party ledger from opening balances and posted entries.',
      dataItReads: 'Ledgers, account groups, and posted voucher entries',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT l.name AS party_name, g.name AS group_name, ((CASE WHEN l.opening_balance_type = 'Cr' THEN -COALESCE(l.opening_balance_paise, 0) ELSE COALESCE(l.opening_balance_paise, 0) END) + COALESCE((SELECT SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE -ve.amount_paise END) FROM voucher_entries ve JOIN vouchers v ON v.id = ve.voucher_id WHERE ve.ledger_id = l.id AND v.is_cancelled = 0 AND v.is_optional = 0), 0)) AS balance_paise FROM ledgers l JOIN account_groups g ON g.id = l.group_id WHERE g.name IN ('Sundry Debtors', 'Sundry Creditors') AND l.is_active = 1 ORDER BY ABS(balance_paise) DESC",
        columns: [
          { key: 'party_name', label: 'Party Name', align: 'left', format: 'text' },
          { key: 'group_name', label: 'Group', align: 'left', format: 'text' },
          { key: 'balance_paise', label: 'Net Balance', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    id: 'starter_monthly_sales_purchases',
    category: 'Reports',
    manifest: {
      schemaVersion: '1.1',
      name: 'Monthly Sales vs Purchases',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Compares total Sales and Purchases month by month.',
      whatItDoes: 'Groups posted Sales and Purchase vouchers by YYYY-MM.',
      dataItReads: 'Posted Sales and Purchase vouchers',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT SUBSTR(date, 1, 7) AS month, SUM(CASE WHEN voucher_type = 'Sales' THEN total_paise ELSE 0 END) AS sales_paise, SUM(CASE WHEN voucher_type = 'Purchase' THEN total_paise ELSE 0 END) AS purchases_paise FROM vouchers WHERE voucher_type IN ('Sales', 'Purchase') AND is_cancelled = 0 AND is_optional = 0 GROUP BY SUBSTR(date, 1, 7) ORDER BY month DESC",
        columns: [
          { key: 'month', label: 'Month', align: 'left', format: 'text' },
          { key: 'sales_paise', label: 'Sales Total', align: 'right', format: 'paise' },
          { key: 'purchases_paise', label: 'Purchases Total', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    id: 'starter_top_20_items',
    category: 'Reports',
    manifest: {
      schemaVersion: '1.1',
      name: 'Top 20 Items by Sales Value',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Ranks your 20 highest-revenue stock items.',
      whatItDoes: 'Sums taxable sales value and quantity sold per stock item.',
      dataItReads: 'Stock items, stock movements, and Sales vouchers',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT si.name AS item_name, si.hsn_code AS hsn, SUM(sm.qty_milli) AS sold_qty_milli, SUM(sm.amount_paise) AS sales_paise FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id JOIN stock_items si ON si.id = sm.item_id WHERE v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0 GROUP BY si.id, si.name, si.hsn_code ORDER BY sales_paise DESC LIMIT 20",
        columns: [
          { key: 'item_name', label: 'Item Name', align: 'left', format: 'text' },
          { key: 'hsn', label: 'HSN', align: 'left', format: 'text' },
          { key: 'sold_qty_milli', label: 'Qty (x1000)', align: 'right', format: 'number' },
          { key: 'sales_paise', label: 'Taxable Sales', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    id: 'starter_slow_moving_stock',
    category: 'Reports',
    manifest: {
      schemaVersion: '1.1',
      name: 'Slow-Moving Stock Register',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Shows active stock items with zero outward sales movements.',
      whatItDoes: 'Finds active stock items that have not appeared on any posted Sales invoice.',
      dataItReads: 'Stock items, stock movements, and Sales vouchers',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT si.name AS item_name, si.hsn_code AS hsn, si.opening_qty_milli AS opening_milli FROM stock_items si WHERE si.is_active = 1 AND NOT EXISTS (SELECT 1 FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id WHERE sm.item_id = si.id AND v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0) ORDER BY si.name ASC",
        columns: [
          { key: 'item_name', label: 'Item Name', align: 'left', format: 'text' },
          { key: 'hsn', label: 'HSN', align: 'left', format: 'text' },
          { key: 'opening_milli', label: 'Opening Qty (x1000)', align: 'right', format: 'number' },
        ],
      },
    },
  },
  {
    id: 'starter_gst_slab_sales',
    category: 'Reports',
    manifest: {
      schemaVersion: '1.1',
      name: 'GST Rate-wise Sales Summary',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Breaks down outward Sales by GST rate slab.',
      whatItDoes: 'Groups posted Sales item lines by GST slab percentage.',
      dataItReads: 'Stock movements and Sales vouchers',
      capability: 'custom_report',
      payload: {
        capability: 'custom_report',
        sql: "SELECT sm.gst_rate_percent AS gst_pct, COUNT(DISTINCT v.id) AS invoice_count, SUM(sm.amount_paise) AS taxable_paise FROM stock_movements sm JOIN vouchers v ON v.id = sm.voucher_id WHERE v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0 GROUP BY sm.gst_rate_percent ORDER BY gst_pct ASC",
        columns: [
          { key: 'gst_pct', label: 'GST Rate %', align: 'right', format: 'number' },
          { key: 'invoice_count', label: 'Invoices', align: 'right', format: 'number' },
          { key: 'taxable_paise', label: 'Taxable Value', align: 'right', format: 'paise' },
        ],
      },
    },
  },
  {
    id: 'starter_optional_vouchers_reminder',
    category: 'Reminders & GST',
    manifest: {
      schemaVersion: '1.1',
      name: 'Post-Dated Vouchers Watch',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Alerts on optional / post-dated vouchers waiting to be regularized.',
      whatItDoes: 'Lists active optional vouchers so upcoming cheques or entries are not missed.',
      dataItReads: 'Vouchers marked optional',
      capability: 'reminder_rule',
      payload: {
        capability: 'reminder_rule',
        title: 'Optional / Post-Dated Vouchers Pending',
        schedule: 'on_open',
        severity: 'warning',
        sql: 'SELECT voucher_type, voucher_number, date, total_paise FROM vouchers WHERE is_optional = 1 AND is_cancelled = 0 ORDER BY date ASC LIMIT 50',
      },
    },
  },
  {
    id: 'starter_b2c_high_value_gst_check',
    category: 'Reminders & GST',
    manifest: {
      schemaVersion: '1.1',
      name: 'High-Value B2C Sales GST Check',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Flags Sales invoices above Rs 2.5 Lakh where party GSTIN is blank.',
      whatItDoes: 'Checks posted Sales vouchers over Rs 2,50,000 against party GSTIN.',
      dataItReads: 'Sales vouchers and party ledgers',
      capability: 'gst_check',
      payload: {
        capability: 'gst_check',
        title: 'Sales > Rs 2.5 Lakh without Party GSTIN',
        sql: "SELECT v.voucher_number, v.date, l.name AS party_name, v.total_paise FROM vouchers v JOIN ledgers l ON l.id = v.party_ledger_id WHERE v.voucher_type = 'Sales' AND v.is_cancelled = 0 AND v.is_optional = 0 AND v.total_paise > 25000000 AND (l.gstin IS NULL OR TRIM(l.gstin) = '')",
      },
    },
  },
  {
    id: 'starter_ca_sales_template',
    category: 'Rules & Templates',
    manifest: {
      schemaVersion: '1.1',
      name: 'CA Sales Register CSV Template',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Standardized CSV layout for sharing outward Sales with your Chartered Accountant.',
      whatItDoes: 'Defines column headers and safe filename pattern for CA Sales Register exports.',
      dataItReads: 'Export layout metadata only',
      capability: 'export_template',
      payload: {
        capability: 'export_template',
        name: 'CA_Sales_Register',
        filenamePattern: 'CA_Sales_Register.csv',
        columns: [
          { key: 'date', label: 'Invoice Date', format: 'date' },
          { key: 'voucher_number', label: 'Invoice No', format: 'text' },
          { key: 'party_name', label: 'Customer Name', format: 'text' },
          { key: 'gstin', label: 'Customer GSTIN', format: 'text' },
          { key: 'subtotal_paise', label: 'Taxable Value', format: 'paise' },
          { key: 'total_paise', label: 'Grand Total', format: 'paise' },
        ],
      },
    },
  },
  {
    id: 'starter_discount_watch_rule',
    category: 'Rules & Templates',
    manifest: {
      schemaVersion: '1.1',
      name: 'Sales Discount Watch (>10%)',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Warns before saving a Sales voucher if discount exceeds 10%.',
      whatItDoes: 'Evaluates discount percentage on Sales drafts and displays a non-blocking warning.',
      dataItReads: 'Current Sales voucher draft fields',
      capability: 'voucher_rule',
      payload: {
        capability: 'voucher_rule',
        voucherTypes: ['Sales'],
        conditions: { op: '>', field: 'maxDiscountPercent', value: 10 },
        actions: [{ kind: 'warn', message: 'Line discount exceeds 10%. Verify manager approval before saving.' }],
      },
    },
  },
  {
    id: 'starter_bank_csv_mapper',
    category: 'Rules & Templates',
    manifest: {
      schemaVersion: '1.1',
      name: 'Bank Statement CSV Draft Mapper',
      version: '1.0.0',
      author: 'LekhaPro Library',
      description: 'Maps standard Date/Narration/Amount CSV columns into Receipt/Payment drafts.',
      whatItDoes: 'Maps bank statement columns to draft voucher fields for manual review (never auto-posts).',
      dataItReads: 'Uploaded CSV file columns only',
      capability: 'import_mapper',
      payload: {
        capability: 'import_mapper',
        targetVoucherType: 'Receipt',
        columnMap: {
          date: 'Transaction Date',
          narration: 'Description',
          amount: 'Credit Amount',
          referenceNo: 'Ref No',
        },
      },
    },
  },
];
