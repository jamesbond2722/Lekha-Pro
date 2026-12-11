# LekhaPro — One-File Statutory Update System ("Statutory Master") Design

> **Covers:** Part B (`Section 6.1`–`6.2`), Owner Request `N1`, and integration with Part G (`ITC` & `Depreciation` keys) and Part F (`Help Center` & `Daily Tips` dynamic values).

---

## 1. Assessment of Existing Batch 4 Pack Importer (What Exists vs. What Is Upgraded)

### Verified Current Capabilities (`electron/engine/statutory/*` & `040_hsn_and_statutory_packs.sql`)
- `statutoryPackParser.ts` parses CSV, XLSX, JSON, or pasted text into `StatutoryPackRow[]` and computes a SHA-256 `sourceHash` [VERIFIED: `electron/engine/statutory/statutoryPackParser.ts:85-94`].
- `statutoryPackCommitter.ts` supports `previewImport` and `commitImport` with `skippedDueToUserOverride` protection and records a row in `statutory_pack_history` [VERIFIED: `electron/engine/statutory/statutoryPackCommitter.ts:22-66,121-126`].
- **Limitations Today:**
  1. Accepts only 4 pack kinds: `'HSN' | 'TDS' | 'TCS' | 'GST_RATE'` [VERIFIED: `src/shared/statutoryTypes.ts:43`].
  2. Does **not** store general statutory thresholds, due dates, cash limits (`40A(3)`, `269ST`), MSME 45-day rules, e-Invoice/e-Way thresholds, Income-Tax slabs, IT Act depreciation block rates, Companies Act Schedule II useful lives, or GST ITC blocked-credit categories.
  3. Lacks **effective-date range querying** (`getStatutoryValue(key, onDate)`) across general rules, lacks cryptographic signature verification (`.lekhapack`), and has no **one-click rollback** snapshot table.
- **Upgrade Decision:** Keep `statutoryPackParser.ts` and `statutoryPackCommitter.ts` intact for bulk CSV/XLSX HSN & TDS rate tables, and build the unified **Statutory Master Register** + signed **`.lekhapack`** engine alongside them as the single source of truth for all statutory rules.

---

## 2. Single Source of Truth: `statutory_master` & `getStatutoryValue(key, onDate)`

### Schema (`electron/migrations/044_statutory_master.sql`)
- **`statutory_master`:** Stores versioned, effective-dated rows keyed by `(key, effective_from)`:
  - `id`: unique row ID (`<key>@<effective_from>`)
  - `key`: stable dot-separated identifier (e.g., `gst.einvoice.turnover_limit_paise`, `tax.dep.block.plant_machinery_15_bp`, `law.cash.expense_limit_40a3_paise`)
  - `domain`: `'GST' | 'TDS_TCS' | 'INCOME_TAX' | 'EINVOICE_EWAY' | 'DUE_DATES' | 'ITC' | 'DEPRECIATION' | 'MCA_OTHER' | 'APP_CONFIG'`
  - `label`: plain-English display name
  - `value_type`: `'paise' | 'basis_points' | 'integer' | 'boolean' | 'date' | 'text' | 'json'`
  - `value_raw`: canonical string representation (integer paise or integer basis points)
  - `unit`: `'paise' | 'bp' | 'days' | 'digits' | 'iso_date' | 'text' | 'json'`
  - `legal_reference`: statutory citation (e.g., `"Section 40A(3), Income-tax Act"`)
  - `effective_from`: ISO date (`YYYY-MM-DD`, inclusive)
  - `effective_to`: nullable ISO date (`YYYY-MM-DD`, inclusive)
  - `pack_version`: release version that installed this row (e.g., `"2026.04.1"`)
  - `is_user_override`: `0` (official pack) or `1` (customized by user/CA; never overwritten silently)
  - `linked_targets_json`: JSON array of screens/engines/reports that consume this key

### Effective-Dating Resolution Rule (`getStatutoryValue(key, onDate)`)
1. Query all rows for `key` where `effective_from <= onDate` AND `(effective_to IS NULL OR effective_to >= onDate)`.
2. Prefer `is_user_override = 1` if present for that date window; otherwise pick the row with the latest `effective_from` (and highest `pack_version`).
3. **Result:** A back-dated voucher entered on `15-Mar-2026` automatically resolves the rule in force on `15-Mar-2026` even if a `.lekhapack` update effective `01-Apr-2026` was installed later.

---

## 3. Whole-System Linkage Diagram

```mermaid
flowchart TD
    PACK[Signed .lekhapack File from Website] --> VERIFY[lekhapackVerifier.ts
Ed25519 Signature + SHA-256]
    VERIFY --> PREVIEW[lekhapackImporter.ts
Before/After Diff + Override Conflicts]
    PREVIEW --> BACKUP[Automatic .lekhabak Backup
Rule 18]
    BACKUP --> DB[(SQLite statutory_master
+ rollback_snapshots)]
    DB --> FN["getStatutoryValue(key, onDate)"]
    FN --> GST[GST Engines: GSTR-1 / 3B / ITC / e-Invoice / e-Way]
    FN --> TDS[TDS/TCS Calculation & Form 26Q/27Q]
    FN --> FA[Fixed Asset Schedule & IT/Books Depreciation]
    FN --> VAL[Voucher Validations: 40A(3) Cash Limit, MSME 45d]
    FN --> CAL[Compliance Due-Dates Calendar & Ready-to-File]
    FN --> HELP[Help Center, Daily Spotlight & Status Bar Version]
```

---

## 4. Offline Cryptographic Security & Safe Loading Flow

1. **Pack Format (`.lekhapack`):** UTF-8 JSON envelope containing `header` (`packId`, `schemaVersion: "1.0"`, `packVersion`, `publisher`, `releaseDate`, `appliesFrom`, `minAppVersion`, `releaseNotes: { en, hi, kn }`), `entries[]` (delta or full register rows), optional `dueDates[]`, optional `tips[]`, `sha256Digest`, and detached Base64 `signature` signed with the owner's offline **Ed25519** private key.
2. **Offline Verification (`lekhapackVerifier.ts`):**
   - Uses Node built-in `node:crypto` (`crypto.verify(null, canonicalBytes, publicKeyPem, sigBuffer)`)—zero external libraries, zero network calls.
   - Rejects unsigned files, files whose SHA-256 digest does not match canonical body bytes, or packs older than the currently installed `packVersion` (unless explicitly re-applying a rollback).
3. **Preview & Conflict Resolution:**
   - Displays every added and updated key with `Before -> After` values, effective date, and affected screens/reports.
   - Any key marked `is_user_override = 1` is flagged as a **User Override Conflict** and skipped by default unless the user ticks **"Overwrite my custom value"**.
4. **Atomic Apply & One-Click Rollback:**
   - Before writing, triggers an automatic `.lekhabak` company backup (Rule 18) and saves a complete pre-apply snapshot in `statutory_pack_rollback_snapshots`.
   - Applies all changes in one SQLite transaction and logs an `audit_log` entry.
   - Clicking **Rollback** restores the exact pre-apply `statutory_master` rows and writes an `audit_log` rollback record.
5. **"Check My Data Against New Rule" Report:**
   - Immediately scans existing vouchers/ledgers against newly tightened thresholds (e.g., cash payments exceeding updated `law.cash.expense_limit_40a3_paise`, or overdue MSME bills) and lists affected voucher numbers for review.

---

## 5. Verification & Test Plan (`tests/phase5aStatutoryMasterEngine.test.ts`)
1. **Effective Dating:** Seed two versions of `gst.einvoice.turnover_limit_paise` (`₹5 Cr` up to `2026-03-31`, `₹2 Cr` from `2026-04-01`); verify `onDate = '2026-03-15'` returns `5000000000` paise and `onDate = '2026-04-05'` returns `2000000000` paise.
2. **Signature & Tamper Rejection:** Generate a test Ed25519 keypair in Vitest, sign a `.lekhapack`, verify valid load passes, then flip 1 digit in a tax rate and verify `verifyLekhaPack` rejects with `INVALID_SIGNATURE`.
3. **User Override Preservation:** Mark a key `is_user_override = 1`, import a signed pack without force-overwrite, and verify the user's custom value remains untouched.
4. **One-Click Rollback:** Apply a pack, verify updated values, execute `rollbackLastStatutoryPack`, and confirm original values are restored.
5. **Data Check Against New Rule:** Lower the cash-payment limit in a pack and run `checkDataAgainstStatutoryRule` against sample vouchers to verify affected vouchers are flagged accurately.
