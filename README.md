# LekhaPro

**100% Offline Windows Desktop Accounting, Inventory, GST & TDS Software for Indian Small Businesses.**

LekhaPro is a keyboard-first, double-entry desktop accounting suite built with **Electron, React, TypeScript, Tailwind CSS, and SQLite (`better-sqlite3`)**. All accounting books, inventory, GST returns, offline OCR bill scanning, offline voice entry, and AI plugin studios run locally on the user's PC with zero cloud lock-in.

---

## Key Capabilities

- **Double-Entry Accounting & Vouchers:**
  - 26 voucher types (`Sales`, `Purchase`, `Receipt`, `Payment`, `Contra`, `Journal`, `Credit Note`, `Debit Note`, `Stock Journal`, `Physical Stock`, `Delivery Note`, `Receipt Note`, `Sales Order`, `Purchase Order`, `Quotation`, `Proforma Invoice`, `Memorandum`, `Reversing Journal`, etc.) accessible via `F4`–`F9`, `Alt+F5`/`Alt+F6`, and **`F10: Other Vouchers`**.
  - Strict `Total Debit == Total Credit` enforcement in code and inside a single SQLite transaction.
  - Cancelled vouchers are never physically deleted (void/cancel + hash-chained `audit_edit_log`).
  - Smart Cash/Bank Buyer Details keyboard flow (`Sales Ledger -> Buyer Name -> Phone -> Buyer GSTIN -> Line Items`).
- **Financial Reports & Monthly-First Drill-Down:**
  - **ICAI Vertical** & **Classic T-Format** Balance Sheet and Profit & Loss with identical totals.
  - Trial Balance, Day Book (`F4` Voucher Types, `F8` Columnar Register, `Alt+A` Add Voucher), Ledger Monthly Summary + Chart, Bills Outstanding, Stock Summary (`Alt+M` Movement & Margin Matrix), Fixed Assets & Depreciation Schedule, and 8-Sheet **Year-End CA Audit Pack (`.xlsx`)**.
  - Global **`Ctrl+K`** Command Palette and universal **`Space`** 4-colour row marking with live Dr/Cr/Net math bar.
- **GST, TDS / TCS & Banking:**
  - **GSTR-1**, **GSTR-3B**, **GSTR-2B** Portal Match (JSON/Excel/CSV import + Portal Download Guide), **ITC Reversals** (Rules 37/42/43), **Portal Excel Export & Edited Excel → Portal JSON Converter**, and **Rule 46/48/49/53** A4 Tax Invoice Print / Save PDF with offline **UPI Payment QR** & **e-Invoice IRN QR**.
  - Centralized **HSN & Statutory Packs** with offline CBIC HSN/SAC reference dictionary and signed `.lekhapack` updates.
  - Banking & BRS, Cheque Register, TDS/TCS applicability guards, Form 26Q / 16A support.
- **Offline AI Tools (Zero Cloud Dependencies):**
  - **Scan Purchase Bill (`scan-engine`):** Offline Tesseract + PDF.js + Layer-0 e-Invoice QR fast-path + 6-signal multi-item row splitter + 1-click Split/Merge/Add/Remove + AI Chatbot JSON fallback + supplier item alias memory (`scan_item_aliases`).
  - **Entry Chat & Offline Voice (`voice-engine`):** Offline `whisper.cpp` speech-to-text (English, Hindi, Kannada) + multi-turn Entry Chat with live books queries and Dr/Cr confirmation cards.
  - **AI & User Plugins Studio:** 100% declarative read-only SQL/JSON plugins, Reconciliation Impact Sandbox, Full Books Audit Scorecard, and actionable **Pass Entry / Fix** voucher pre-fill.
- **Data Safety & Migration:**
  - Immutable `.lekhabak` backups with SHA-256 verification and automatic `ensureFreshBackup` gates.
  - Tally XML / Live Port 9000 sync and 2-sheet Bulk Excel Voucher Importer (supporting value-only 0-qty stock lines via schema v49).

---

## Tech Stack & Architecture

- **Desktop Shell:** Electron (`electron/main.cjs`, `electron/preload.cjs`)
- **Database & Engine:** SQLite via `better-sqlite3` (`electron/db/`, `electron/engine/`, `electron/migrations/` — currently schema v49 with 124 tables)
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS (`src/`) with semantic theme tokens (`src/theme/`)
- **Testing:** Vitest (`tests/`), Playwright (`npm run test:e2e`), and quality guardrails (`scripts/`)

### Non-Negotiable Engineering Rules (see `AGENTS.md` & `GEMINI.md`)
1. **Integer Money & Quantities:** All money is stored as integer **paise** (`100 = ₹1.00`); all quantities are integer **thousandths (`qty_milli`)** (`2500 = 2.500`). Never use floating-point math for money.
2. **Engine-Only Writes:** React components never write directly to SQLite or `localStorage`; all mutations flow through `electron/engine/*` and `src/services/*`.
3. **UI & Accessibility Standards:** Semantic theme tokens only (`npm run check:colors`), all dialogs wrapped in `ModalShell` (`npm run check:modals`), centralized shortcuts in `src/shortcuts/` (`npm run check:wording`), and UTF-8 clean (`npm run check:encoding`).

---

## Project Structure

```text
├── electron/               # Electron main/preload, SQLite db, migrations (001–049), engines
├── src/                    # React UI, components, context, hooks, services, shortcuts, theme
├── scan-engine/            # Offline bill OCR parser, row extractor, review model, adapters
├── voice-engine/           # Offline intent parser, Indian number words, Entry Chat manager
├── scripts/                # Build, smoke test, color/modal/wording/encoding guardrail checks
├── tests/                  # Vitest unit, integration, UI, and golden test suites
├── AGENTS.md               # Core accounting, money, and UI rules
└── GEMINI.md               # Fast per-phase verification & release gate rules
```

---

## Getting Started (Windows)

```powershell
# 1. Install dependencies (skip native rebuild if VS C++ Build Tools are absent)
npm install --ignore-scripts

# 2. Run typecheck and guardrail checks
npm run typecheck
npm run check:colors
npm run check:wording
npm run check:modals
npm run check:encoding

# 3. Run tests
npm run test:golden
npm test

# 4. Build & package Windows NSIS installer (release/LekhaPro Setup 1.0.0.exe)
npm run dist
npm run smoke:packaged
```

### Offline OCR & Whisper Assets (Not Committed to Git)
Large binary model files are excluded via `.gitignore`:
- **OCR (`public/ocr/lang/`):** `eng.traineddata`, `hin.traineddata`, `kan.traineddata` from `tesseract-ocr/tessdata_fast` (run `node scripts/copy-ocr-assets.mjs`).
- **Voice (`resources/whisper/`):** `whisper-cli.exe` / DLLs from `ggml-org/whisper.cpp` releases and `models/ggml-base.bin` from Hugging Face.
