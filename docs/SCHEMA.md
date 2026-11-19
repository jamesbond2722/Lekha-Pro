# LekhaPro SQLite Database Architecture & Schema Specification

## 1. Architectural Overview
LekhaPro uses a high-performance, offline-first, two-tier SQLite architecture:
1. **Global App Database (`app.db`)**: Stored in user app data; tracks local users, companies registry (pointers to company `.lekha` files), and UI app settings.
2. **Per-Company Database (`<company_name>.lekha`)**: Standalone SQLite database with WAL (Write-Ahead Logging) enabled. Can be copied, emailed, or backed up as a single file.

---

## 2. Core Numerical Invariants (Never Violate)
1. **Money is always an INTEGER number of paise**:
   - `₹100.50` is stored as `10050`.
   - Never use `REAL` or floating-point column types for money.
2. **Quantities are always INTEGER thousandths (`qty_milli`)**:
   - `2.500 kg` or `2.5 Pcs` is stored as `2500`.
   - Ensures fractional quantities (e.g. 1.250 kg) avoid floating-point drift.
3. **Double-Entry Balance Guarantee**:
   - Every posted voucher must satisfy `Total Debit == Total Credit` inside a single database transaction.
4. **Soft Deletion & Non-repudiation**:
   - Posted vouchers are never physically deleted (`is_cancelled = 1` with audit entry).

---

## 3. Global Database Tables (`app.db`)

| Table | One-line Plain English Description |
|---|---|
| `users` | Stores local desktop user accounts, roles, and optional security PINs. |
| `companies` | Registry of company `.lekha` database files on the Windows filesystem. |
| `app_settings` | Desktop app configuration such as UI theme, scale, and printer profiles. |

---

## 4. Per-Company Database Tables (`<company>.lekha`)

| Table | One-line Plain English Description |
|---|---|
| `settings` | Stores company master details including legal name, GSTIN, state code, and financial year. |
| `account_groups` | Stores the hierarchical tree of accounting groups (e.g., Sundry Debtors under Current Assets). |
| `ledgers` | Stores the complete chart of accounts (banks, cash, customers, suppliers, expenses, and taxes). |
| `units` | Stores measurement units for inventory items (Pieces, Kilograms, Boxes, Liters) and decimal places. |
| `stock_groups` | Stores inventory product categories (e.g. Hardware, Electronics, Raw Materials). |
| `stock_categories` | Stores secondary product attributes (e.g. Brand, Grade, or Model family). |
| `godowns` | Stores warehouse and physical storage locations for tracking multi-location inventory. |
| `stock_items` | Stores inventory products with HSN code, GST rate, opening stock, and reorder levels. |
| `voucher_types` | Stores voucher configurations (Sales, Purchase, Payment, Receipt, Contra, Journal) and numbering. |
| `vouchers` | Stores transaction headers with date, voucher number, party, invoice totals, and cancellation state. |
| `voucher_entries` | Stores individual double-entry debits and credits in paise linked to ledger accounts. |
| `stock_movements` | Stores inventory inwards and outwards movements in thousandths linked to voucher entries. |
| `bill_references` | Stores bill-by-bill invoice allocations (New Ref, Agst Ref, Advance) for receivables & payables. |
| `audit_log` | Stores an append-only, tamper-evident record of all accounting and master changes. |

---

## 5. Column Verification Checklist (Integrity Guard)

All monetary fields are strictly `INTEGER` (Paise):
- `ledgers.opening_balance_paise`: INTEGER
- `stock_items.opening_rate_paise`: INTEGER
- `stock_items.opening_value_paise`: INTEGER
- `stock_items.standard_selling_rate_paise`: INTEGER
- `stock_items.standard_purchase_rate_paise`: INTEGER
- `vouchers.subtotal_paise`: INTEGER
- `vouchers.cgst_paise`: INTEGER
- `vouchers.sgst_paise`: INTEGER
- `vouchers.igst_paise`: INTEGER
- `vouchers.round_off_paise`: INTEGER
- `vouchers.total_paise`: INTEGER
- `voucher_entries.amount_paise`: INTEGER
- `stock_movements.rate_paise`: INTEGER
- `stock_movements.amount_paise`: INTEGER
- `stock_movements.cgst_paise`: INTEGER
- `stock_movements.sgst_paise`: INTEGER
- `stock_movements.igst_paise`: INTEGER
- `stock_movements.total_paise`: INTEGER
- `bill_references.amount_paise`: INTEGER

All quantity fields are strictly `INTEGER` (Thousandths / `qty_milli`):
- `stock_items.opening_qty_milli`: INTEGER
- `stock_items.min_stock_level_milli`: INTEGER
- `stock_movements.qty_milli`: INTEGER

---

## 6. Migration and Indexing Strategy
- Per-company SQLite databases use `PRAGMA user_version = 1`.
- Foreign key constraints are enforced with `PRAGMA foreign_keys = ON`.
- High-traffic query indexes are created on:
  - `vouchers(date)`, `vouchers(voucher_type)`, `vouchers(voucher_number)`
  - `voucher_entries(voucher_id)`, `voucher_entries(ledger_id)`
  - `stock_movements(voucher_id)`, `stock_movements(item_id)`
  - `bill_references(ledger_id)`
  - `audit_log(entity_type, entity_id)`
