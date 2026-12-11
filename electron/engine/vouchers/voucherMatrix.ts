import type { SqliteDatabase } from '../types';

export interface VoucherTypeConfig {
  name: string;
  category: 'Sales' | 'Purchase' | 'Payment' | 'Receipt' | 'Contra' | 'Journal';
  affects_stock: boolean;
  affects_accounts: boolean;
  is_order: boolean;
  needs_party: boolean;
  is_optional: boolean;
  print_template?: string;
  feature_key?: string;
}

export const VOUCHER_TYPE_MATRIX: Record<string, VoucherTypeConfig> = {
  // Accounting
  'Payment': { name: 'Payment', category: 'Payment', affects_stock: false, affects_accounts: true, is_order: false, needs_party: false, is_optional: false, print_template: 'standard_payment' },
  'Receipt': { name: 'Receipt', category: 'Receipt', affects_stock: false, affects_accounts: true, is_order: false, needs_party: false, is_optional: false, print_template: 'standard_receipt' },
  'Contra': { name: 'Contra', category: 'Contra', affects_stock: false, affects_accounts: true, is_order: false, needs_party: false, is_optional: false },
  'Journal': { name: 'Journal', category: 'Journal', affects_stock: false, affects_accounts: true, is_order: false, needs_party: false, is_optional: false },
  'Debit Note': { name: 'Debit Note', category: 'Journal', affects_stock: false, affects_accounts: true, is_order: false, needs_party: true, is_optional: false },
  'Credit Note': { name: 'Credit Note', category: 'Journal', affects_stock: false, affects_accounts: true, is_order: false, needs_party: true, is_optional: false },
  'Memorandum': { name: 'Memorandum', category: 'Journal', affects_stock: false, affects_accounts: false, is_order: false, needs_party: false, is_optional: true },
  'Reversing Journal': { name: 'Reversing Journal', category: 'Journal', affects_stock: false, affects_accounts: false, is_order: false, needs_party: false, is_optional: true },
  'Optional': { name: 'Optional', category: 'Journal', affects_stock: false, affects_accounts: false, is_order: false, needs_party: false, is_optional: true },

  // Inventory
  'Sales': { name: 'Sales', category: 'Sales', affects_stock: true, affects_accounts: true, is_order: false, needs_party: true, is_optional: false, print_template: 'tax_invoice' },
  'Purchase': { name: 'Purchase', category: 'Purchase', affects_stock: true, affects_accounts: true, is_order: false, needs_party: true, is_optional: false, print_template: 'purchase_voucher' },
  'Sales Return': { name: 'Sales Return', category: 'Sales', affects_stock: true, affects_accounts: true, is_order: false, needs_party: true, is_optional: false },
  'Purchase Return': { name: 'Purchase Return', category: 'Purchase', affects_stock: true, affects_accounts: true, is_order: false, needs_party: true, is_optional: false },
  'Stock Journal': { name: 'Stock Journal', category: 'Journal', affects_stock: true, affects_accounts: false, is_order: false, needs_party: false, is_optional: false, feature_key: 'inventory' },
  'Physical Stock': { name: 'Physical Stock', category: 'Journal', affects_stock: true, affects_accounts: false, is_order: false, needs_party: false, is_optional: false, feature_key: 'inventory' },
  'Delivery Note': { name: 'Delivery Note', category: 'Sales', affects_stock: true, affects_accounts: false, is_order: false, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Receipt Note': { name: 'Receipt Note', category: 'Purchase', affects_stock: true, affects_accounts: false, is_order: false, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Rejections In': { name: 'Rejections In', category: 'Sales', affects_stock: true, affects_accounts: false, is_order: false, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Rejections Out': { name: 'Rejections Out', category: 'Purchase', affects_stock: true, affects_accounts: false, is_order: false, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },

  // Orders & Quotes
  'Sales Order': { name: 'Sales Order', category: 'Sales', affects_stock: false, affects_accounts: false, is_order: true, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Purchase Order': { name: 'Purchase Order', category: 'Purchase', affects_stock: false, affects_accounts: false, is_order: true, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Proforma Invoice': { name: 'Proforma Invoice', category: 'Sales', affects_stock: false, affects_accounts: false, is_order: true, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Quotation': { name: 'Quotation', category: 'Sales', affects_stock: false, affects_accounts: false, is_order: true, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Delivery Challan': { name: 'Delivery Challan', category: 'Sales', affects_stock: true, affects_accounts: false, is_order: true, needs_party: true, is_optional: false, feature_key: 'orders_and_challans' },
  'Material In': { name: 'Material In', category: 'Purchase', affects_stock: true, affects_accounts: false, is_order: false, needs_party: false, is_optional: false, feature_key: 'orders_and_challans' },
  'Material Out': { name: 'Material Out', category: 'Sales', affects_stock: true, affects_accounts: false, is_order: false, needs_party: false, is_optional: false, feature_key: 'orders_and_challans' }
};

export function getVoucherTypeConfig(name: string): VoucherTypeConfig {
  return VOUCHER_TYPE_MATRIX[name] || {
    name,
    category: 'Accounting',
    affects_stock: false,
    affects_accounts: true,
    is_order: false,
    needs_party: false,
    is_optional: false
  };
}

export function seedVoucherTypeMatrix(db: SqliteDatabase): void {
  const stmt = db.prepare(`
    INSERT INTO voucher_types (
      id, name, category, numbering_method, next_number, is_default,
      affects_stock, affects_accounts, is_order, needs_party, is_optional, print_template, feature_key
    ) VALUES (?, ?, ?, 'Auto', 1, 1, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      affects_stock = excluded.affects_stock,
      affects_accounts = excluded.affects_accounts,
      is_order = excluded.is_order,
      needs_party = excluded.needs_party,
      is_optional = excluded.is_optional,
      print_template = excluded.print_template,
      feature_key = excluded.feature_key
  `);

  for (const [name, cfg] of Object.entries(VOUCHER_TYPE_MATRIX)) {
    const id = `vtype_${name.toLowerCase().replace(/\s+/g, '_')}`;
    stmt.run(
      id,
      cfg.name,
      cfg.category,
      cfg.affects_stock ? 1 : 0,
      cfg.affects_accounts ? 1 : 0,
      cfg.is_order ? 1 : 0,
      cfg.needs_party ? 1 : 0,
      cfg.is_optional ? 1 : 0,
      cfg.print_template ?? null,
      cfg.feature_key ?? null
    );
  }
}
