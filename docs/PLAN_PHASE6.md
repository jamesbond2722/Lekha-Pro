# LekhaPro: Phase 6 Onwards Build Plan (for Antigravity)

**Date:** 20 Nov 2026. **Starts after:** Phase 5.4 (engine, tabs, groups, ledgers, stock groups, categories, units, godowns).
**Based on:** `LekhaPro_Phase5_Source.zip` (read), `TallyPrime_Edit_Log_Detailed_Specification.md` (read).
**Vision:** one offline accounting suite. At company creation the user picks an **industry**; LekhaPro turns on the right chart of accounts, vouchers, reports, dashboard widgets, statutory calendar and plugins. Anything else can be switched on later.

---

## 0. How to use this file

1. Do phases in order. One task = one prompt = one test run = one Git commit.
2. Paste this into Antigravity for every task: *"Read `docs/PLAN_PHASE6.md` section 1 (Global Rules) and execute task X.Y only. Do not touch other tasks. Add Vitest tests. Run all tests. Report files changed."*
3. Items marked **[VERIFY]** are law/rate/portal facts that change. Never hardcode them. Store them as **dated data rows** (see 1.7) and confirm with a CA.
4. Use dummy data only when working with any cloud AI.

---

## 1. Global Rules (apply to every task)

1.1 Money = integer paise. Quantity = integer milli. **Rates = integer basis points** (`rate_bp`, 18% = 1800, 2.5% = 250, 0.1% = 10). Zero floats anywhere.
1.2 Every file < 300 lines. Split early.
1.3 Every write goes through the posting engine in one SQLite transaction; the **edit log row commits in the same transaction** (Phase 6).
1.4 Nothing posted is hard-deleted. Soft cancel + log.
1.5 Every new table gets: `id TEXT PK`, `created_at`, `updated_at`, and indexes for every foreign key and every date/filter column used in reports.
1.6 Every screen: keyboard-only usable, `Esc` goes back one level, `Enter` drills down, `Alt+G` search finds it, appears only if its **feature flag** is on (Phase 7).
1.7 **Statutory data is data, not code.** Tables `tax_rates`, `tds_sections`, `due_date_rules`, `thresholds`, each with `effective_from`, `effective_to`, `source_note`, `verified_on`. Reports pick the row valid on the voucher date.
1.8 **Income-tax Act note [VERIFY]:** the Income-tax Act, 2025 is understood to replace the 1961 Act from 1 April 2026 (renumbered sections, "tax year"). Keep a `section_map(old_ref, new_ref, topic)` table and show both labels. Never hardcode a section number in code.
1.9 New SQL goes in `electron/migrations/NNN_name.sql` (next is `005`). Never edit an old migration.
1.10 All lists support: type-to-search, column sort, `Ctrl+F` find, filter bar, export (see Phase 8).
1.11 Each phase ends with: tests green, a benchmark if it touches reports, `CHANGELOG.md` entry, Git tag `phase-N`.

---

## 2. Review of the current code (what I found)

| # | Finding | Risk | Fixed in |
|---|---|---|---|
| 1 | `audit_log` stores only a `details_json`; `entity_type` limited to 4 values; no before/after snapshots, no hash chain, no version numbers | Does not meet Companies (Accounts) Rules 3(1) style edit log; weak for any auditor | 6.1 to 6.3 |
| 2 | No financial-year table; opening balances live on `ledgers.opening_balance_paise` | Year closing and new-year carry-forward impossible | 6.5 |
| 3 | No lock date / period lock | Old periods editable | 6.6 |
| 4 | `ledgers.tax_rate_percent` is INTEGER | Cannot hold 2.5%, 0.25%, 1.5% GST rates | 6.8, 12.1 |
| 5 | Voucher header holds only `cgst/sgst/igst` totals; no cess, TCS, TDS, discount, freight columns | Needed for GSTR-1 and e-invoice | 9.x, 12.x |
| 6 | `voucher_entries` and `stock_movements` have no date column; indexes are single-column | Ledger and stock reports need a join on every row; slow at 50k+ vouchers | 6.9 |
| 7 | better-sqlite3 is synchronous in Electron main process | A heavy report freezes the whole app | 6.10 |
| 8 | Client state (`dbSync.ts`, `AppContext`) appears to load data into React state [VERIFY by opening these files] | Memory and startup time grow with data | 6.11 |
| 9 | No `PRAGMA journal_mode=WAL` found by search in `electron/` [VERIFY in `dbManager.ts`] | Your rules say WAL; confirm it is really set | 6.9 |
| 10 | `entity_registry.json` has Proprietorship, Partnership; LLP, HUF "coming soon"; no Trust, Society, Educational Trust | Core of your requirement | 7.x, 15.x |
| 11 | `ledgers.name` is globally UNIQUE | Fine (Tally-like) but student/party sub-ledgers must NOT be created as ledgers (see 15.2) | 15.2 |
| 12 | No cost centre / fund / project dimension | Needed for trusts, projects, branches | 9.6 |

---

## 3. Roadmap and tiers

| Tier | Phases | Meaning |
|---|---|---|
| **Tier 1: Day-1 release** | 6 Integrity, 7 Industry engine, 8 Report framework, 9 Vouchers, 10 Banking, 11 Inventory, 12 GST, 13 TDS/TCS/Income tax, 14 Statutory centre | A CA can run a real business or trust on it |
| **Tier 2: Differentiators** | 15 Educational and charitable trusts, 16 Industry packs, 17 Import and migration, 18 Users, security, backup | Reasons to switch from Tally |
| **Tier 3: Advanced and futuristic** | 19 Plugins, 20 Smart layer (offline AI, OCR, forecasts, anomaly), 21 CA collaboration, 22 Release | Advantage over everyone |

---

# PHASE 6: Integrity, Performance and Year-End (foundation for everything)

**Goal:** make the books audit-proof and fast before adding features. Do not skip.

**6.1 Canonical serializer.** `electron/engine/audit/canonicalJson.ts`: sorted keys, amounts as integers, null and empty string treated the same, stable line IDs. Test: saving an unchanged voucher produces zero diff.

**6.2 Edit log tables** (follow the uploaded Tally spec, SQLite flavour). Migration `005_edit_log.sql`:
```sql
CREATE TABLE audit_edit_log (
  id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL,
  version_number INTEGER NOT NULL, action TEXT NOT NULL
    CHECK(action IN ('CREATE','ALTER','CANCEL','DELETE','RESTORE','LOCK','UNLOCK','LOGIN','PRINT','EXPORT','SETTING')),
  prev_snapshot_json TEXT, curr_snapshot_json TEXT, changed_fields_json TEXT,
  reason TEXT, user_id TEXT NOT NULL, machine_name TEXT, app_version TEXT,
  prev_hash TEXT, row_hash TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(entity_type, entity_id, version_number));
CREATE INDEX idx_ael_entity ON audit_edit_log(entity_type, entity_id);
CREATE INDEX idx_ael_time ON audit_edit_log(created_at);
CREATE INDEX idx_ael_user ON audit_edit_log(user_id, created_at);
CREATE TRIGGER ael_no_update BEFORE UPDATE ON audit_edit_log BEGIN SELECT RAISE(ABORT,'edit log is immutable'); END;
CREATE TRIGGER ael_no_delete BEFORE DELETE ON audit_edit_log BEGIN SELECT RAISE(ABORT,'edit log is immutable'); END;
```
Tracked entities: voucher (incl. lines, stock, bill, batch allocations), ledger, group, stock item, stock group, unit, godown, cost centre, company settings, feature flags, tax setup, lock dates, user and role changes, student and fee structure (Phase 15). Keep old `audit_log` readable; copy its rows into the new table once with `action` mapped.

**6.3 Interceptor.** `electron/engine/audit/withAudit.ts`: wrapper used by every write. Loads previous snapshot, runs the change, computes deep diff by stable line IDs, computes `row_hash = SHA-256(prev_hash + canonical(curr) + metadata)`, inserts the log row, all inside the same transaction. If the log insert fails, the business write rolls back. The edit log **cannot be switched off**.

**6.4 Auditor UI.** `Display > Audit > Edit Log`: version history per voucher/ledger, side-by-side diff, **Show Altered Values Only** toggle (`F12`), Deleted/Cancelled Vouchers report, Day Book filter pills (Created, Altered, Cancelled), "Verify chain" button (re-computes hashes; shows green or the first broken row), user/date/entity filters.

**6.5 Financial years.** Migration `006_financial_years.sql`:
```sql
CREATE TABLE financial_years (id TEXT PRIMARY KEY, label TEXT NOT NULL UNIQUE, start_date TEXT NOT NULL,
  end_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
  closed_at TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE ledger_fy_opening (ledger_id TEXT NOT NULL REFERENCES ledgers(id), fy_id TEXT NOT NULL REFERENCES financial_years(id),
  amount_paise INTEGER NOT NULL, dr_cr TEXT NOT NULL CHECK(dr_cr IN ('Dr','Cr')), PRIMARY KEY(ledger_id, fy_id));
CREATE TABLE stock_fy_opening (item_id TEXT, godown_id TEXT, fy_id TEXT, qty_milli INTEGER NOT NULL, value_paise INTEGER NOT NULL,
  PRIMARY KEY(item_id, godown_id, fy_id));
```
"Year-end closing" wizard: (1) checks (unposted drafts, negative stock, suspense balance, bank unreconciled count), (2) compute P&L, (3) create next FY with carried-forward openings (balance-sheet ledgers only; P&L balance moved to Capital/Reserves per entity type), (4) closing stock becomes opening stock, (5) bill-wise pending carried forward, (6) mark year closed (reopen needs unlock and is logged).

**6.6 Lock dates.** Setting `books_locked_till` and per-voucher-type lock; password-protected override; every override logged. Posting, editing or cancelling a voucher on or before the lock date is blocked in the engine (not only the UI).

**6.7 Voucher numbering.** `voucher_series(id, voucher_type, name, prefix, suffix, start_no, width, fy_id, method('auto','manual','none'), restart('yearly','never'))`. Gap-less auto numbers per series per FY, allocated inside the posting transaction. Cancelled numbers are retained (GST requires traceability).

**6.8 Rates as basis points.** Migration adds `rate_bp` to tax ledgers; backfill from `tax_rate_percent * 100`; keep the old column until Phase 12 finishes, then stop reading it.

**6.9 Database tuning.**
- On open: `journal_mode=WAL`, `synchronous=NORMAL`, `foreign_keys=ON`, `busy_timeout=5000`, `temp_store=MEMORY`, `cache_size=-64000`.
- Add `voucher_date TEXT` to `voucher_entries` and `stock_movements` (backfill, keep in sync in the engine). Indexes: `voucher_entries(ledger_id, voucher_date)`, `voucher_entries(voucher_date)`, `stock_movements(item_id, voucher_date)`, `vouchers(voucher_type, date)`, `vouchers(party_ledger_id, date)`, `bill_references(ledger_id, status)`.
- Cache table `ledger_month_totals(ledger_id, fy_id, month, dr_paise, cr_paise)` updated inside the posting transaction. Trial Balance, group summaries and dashboard read from it; the drill-down reads raw entries.
- Weekly/optional: `PRAGMA optimize`, `wal_checkpoint(TRUNCATE)` on close, "Check and repair data" utility using `PRAGMA integrity_check`.

**6.10 Move heavy work off the UI thread.** Run the DB in an Electron `utilityProcess` (or worker thread) and talk to it over IPC with typed request/response and cancellation. Reports run there. UI shows progress and stays responsive.

**6.11 Paginated IPC.** Lists and registers fetch with `{limit, cursor, sort, filters}`. Renderer never holds all vouchers. Virtualized grids (`@tanstack/react-virtual`). Master data (ledgers, items) may be cached, vouchers may not.

**6.12 Benchmark harness.** `scripts/seed-bench.ts` generates 100,000 vouchers, 400,000 entries, 5,000 ledgers, 10,000 items. `tests/bench/` fails if: Trial Balance > 500 ms, Ledger with 10,000 lines first page > 150 ms, voucher save > 50 ms, Stock Summary > 800 ms, app cold start > 3 s, Day Book page > 100 ms.

**6.13 Global search index.** SQLite FTS5 table `search_index(kind, ref_id, text)` for ledgers, items, vouchers (number, party, narration, reference), students (Phase 15). Feeds `Alt+G`, list search, and the Phase 20 assistant.

**Done when:** tamper test (change one row via raw SQL) is caught by "Verify chain"; a locked period rejects edits from the engine; benchmark passes; year-end wizard creates FY 2 with correct openings on a seeded company.
