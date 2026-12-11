# Part H: Security & Privacy Audit, 100k-Voucher Performance Plan, Installer & Translations

## 1. Security & Privacy Review (`H1`)

| Risk Area | Current Mechanism Verified in Code | Hardening / Action Required | Severity |
|---|---|---|---|
| **IPC Origin & Preload Surface** | `electron/ipcGuard.cjs` wraps `ipcMain.handle` to verify `event.senderFrame.url` belongs to app origin (`isAppOrigin`) and restricts `openExternal` to 9 official `.gov.in` domains + `mailto:`. `electron/preload.cjs` exposes narrow domain bridges (`electronAPI`, `lekhaOcr`, `lekhaVoice`, `lekhaAuth`, `dbBridge`). | Keep `contextIsolation: true`, `nodeIntegration: false`, and reject any non-app frame URL. | Low (Verified) |
| **RBAC Permission Enforcement** | `electron/engine/auth/authEngine.ts` enforces 4 roles (`Owner`, `Accountant`, `Auditor`, `DataEntry`) across 20 backend `Permission` keys; `queryPermissions.ts` gates mutating queries (`Auditor` is strictly read-only). | Register new Phase 5A–6B mutating queries (`statutoryPackCommit`, `fy:postDepreciationSuggestion`, `fixedAssets:saveMappings`) in `queryPermissions.ts` (`settings.manage` / `lockDate.manage`). | Medium |
| **Password & Period-Lock Hashing** | `authEngine.ts` and `lockDates.ts` use Node built-in `crypto.scryptSync` with random per-user salt (with legacy SHA-256 read compatibility in `lockDates.ts`). | Enforce minimum password length on owner setup and log failed login attempts (`login_failures` in `app_002_auth.sql`). | Low (Verified) |
| **Database Encryption at Rest** | Company files are standard SQLite WAL files (`better-sqlite3` v13.2.0, unencrypted on disk so standard SQLite tools and Windows backups work). | **Owner Decision Option:** Keep unencrypted `.lekha` files protected by Windows NTFS user profile permissions + scrypt app login + encrypted backup option, OR adopt SQLCipher (`@journeyapps/sqlcipher` — requires new native dependency approval under `AGENTS.md` Rule 8). Recommend keeping standard `better-sqlite3` in v1.0 with optional password-protected backup archives. | Medium |
| **Untrusted Uploaded Files** | `lekhapackVerifier.ts` verifies Ed25519/RSA signatures via `node:crypto`; `chatbotBillParser.ts` caps payload at `512 KB` and uses `JSON.parse` only; `pluginSqlGuard.ts` blocks non-`SELECT` SQL in user plugins. | Enforce `10 MB` max size on `.lekhapack` and `.xml` imports; never execute `eval()` or `new Function()`. | Low (Verified) |
| **Privacy in Support & Chatbot** | `supportAndUpdate.ts` (`writeSupportBundle`) exports only `main.log` tail and system diagnostics with **zero accounting data**; `generateChatbotBillPrompt` omits company names/GSTINs unless user ticks opt-in box. | Add automated test verifying `writeSupportBundle` output never contains company GSTIN, party names, or voucher numbers. | Low (Verified) |

---

## 2. Performance & Scale Budgets (`H2` — `100,000` Vouchers & `5,000` Ledgers)

### 2.1 Target Latency Budgets (Ordinary Office Windows PC, SSD, 8 GB RAM)
| Operation | Target Budget | Existing Harness / Mechanism |
|---|---|---|
| Cold App Launch to Interactive Welcome/Home | `< 3.0 s` | `dist-electron/main.cjs` bundled with `esbuild` |
| Open `100,000`-Voucher Company & Render Home | `< 1.5 s` | SQLite WAL + `cache_size = -64000` (`010_database_tuning.sql`) |
| Trial Balance (`100,000` vouchers, full FY) | `< 800 ms` (`< 500 ms` for `2,500` in `benchmarkHarness.test.ts`) | Composite index `idx_vouchers_date` + `034_perf_tb_index.sql` |
| Day Book / Ledger Scroll (`3,000+` visible rows) | `< 16 ms` per frame (`60 fps`) | Windowed rendering (`useWindowedListRange.ts`) + single-frame `useScrollSelectorSync.ts` |
| FTS5 Global Search (`Ctrl+K` across `100k` vouchers) | `< 120 ms` | SQLite FTS5 virtual table (`011_fts5_search_index.sql`) |
| Fixed Assets Auto-Fetch & Dual Depreciation Run | `< 250 ms` | Indexed `voucher_entries(ledger_id)` + `vouchers(date)` |
| `100,000`-Row Excel (`.xlsx`) Export | `< 8.0 s` with progress & Cancel | Streaming XML row buffer in `xlsxWriter.ts` |

### 2.2 Scale Plan (`scripts/seed-bench.ts` & `tests/bench`)
- Extend `scripts/seed-bench.ts` to support a `100,000`-voucher stress profile (`npm run test:perf`) alongside the fast `2,500`-voucher CI gate.
- Run OCR (`tesseract.js` / `windows-ocr.ps1`) and Whisper speech-to-text in background worker/IPC processes so UI typing never blocks.

---

## 3. Installer, Distribution & Migration Checklist (`H3`)

1. **`electron-builder` Packaging (`package.json` lines 76–144):**
   - `files` whitelist explicitly includes **only** `dist/**/*`, `dist-electron/**/*`, `node_modules/{better-sqlite3,bindings,file-uri-to-path,electron-log}/**/*`, and `package.json`. Leftover root folders (`temp_test_*/`, `test-results/`) are excluded from the ASAR package and must be deleted from source root prior to release.
   - `extraResources` bundles `templates`, `migrations`, `defs`, `ocr/windows-ocr.ps1`, and `whisper` offline.
2. **User Data Survival Across Upgrades & Uninstall:**
   - Company databases (`Documents/LekhaPro/companies/*.lekha`) and `app.db` (`%APPDATA%/LekhaPro/app.db`) reside outside the NSIS installation directory (`Program Files/LekhaPro`), so upgrading or uninstalling the application never deletes accounting books.
3. **Windows Code Signing (`win.signAndEditExecutable`):**
   - Currently `false` in `package.json` line 125. Before public distribution, sign the NSIS installer (`LekhaPro Setup 1.0.0.exe`) with an EV or OV Authenticode certificate so Windows SmartScreen does not warn users.
4. **Offline Updates Only:**
   - Zero auto-update network polling. Program installers verify via `verifyOfflineUpdateFile` (SHA-256) and statutory packs verify via `lekhapackVerifier.ts` (digital signature).
5. **Migration Sequence (`044`–`046`):**
   - `044_statutory_master.sql` (Statutory Master register & pack history)
   - `045_ledger_itc_and_fixed_assets.sql` (Ledger `itc_nature` & capital goods ITC tracking)
   - `046_fixed_assets_schedule_and_yearend.sql` (Read-only fixed assets schedule & year-end suggestion runs)

---

## 4. Multilingual Translation Review Sheet (`H4` — English, Hindi & Kannada)

> All AI-drafted Hindi (`hi`) and Kannada (`kn`) strings in Phases 5A–7A are tagged `"draft, owner to review"` and must be checked by a native speaker/accountant before v1.0 release.

| Screen / Module | English (`en`) | Hindi (`hi` — Draft) | Kannada (`kn` — Draft) | Reviewer Sign-Off |
|---|---|---|---|---|
| Fixed Assets & Depreciation | `Fixed Assets & Depreciation Schedule` | `स्थायी संपत्ति और मूल्यह्रास अनुसूची` | `ಸ್ಥಿರ ಆಸ್ತಿಗಳು ಮತ್ತು ಸವಕಳಿ ಪಟ್ಟಿ` | `[ ] Pending` |
| Balance Sheet Recon Strip | `Schedule total vs Balance Sheet: difference ₹0.00` | `अनुसूची कुल बनाम बैलेंस शीट: अंतर ₹0.00` | `ಪಟ್ಟಿ ಒಟ್ಟು ಮತ್ತು ಬ್ಯಾಲೆನ್ಸ್ ಶೀಟ್ ವ್ಯತ್ಯಾಸ ₹0.00` | `[ ] Pending` |
| Year-End One-Click Post | `Post this entry` | `यह प्रविष्टि दर्ज करें` | `ಈ ನಮೂದನ್ನು ದಾಖಲಿಸಿ` | `[ ] Pending` |
| Blocked ITC Dialog | `ITC is blocked for this ledger, as per its nature` | `इस खाते की प्रकृति के अनुसार इस पर ITC अवरुद्ध है` | `ಈ ಲೆಡ್ಜರ್ ಸ್ವಭಾವದ ಪ್ರಕಾರ ITC ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ` | `[ ] Pending` |
| Expense GST Option | `Treat GST as expense/cost, no ITC` | `GST को खर्च/लागत मानें, ITC नहीं` | `GST ಅನ್ನು ವೆಚ್ಚವಾಗಿ ಪರಿಗಣಿಸಿ, ITC ಇಲ್ಲ` | `[ ] Pending` |
| Capital Goods Option B | `Capitalise the GST` | `GST को संपत्ति लागत में जोड़ें` | `GST ಅನ್ನು ಆಸ್ತಿ ವೆಚ್ಚಕ್ಕೆ ಸೇರಿಸಿ` | `[ ] Pending` |
| AI Chatbot Scan Fallback | `Scan not working? Use an AI chatbot` | `स्कैन काम नहीं कर रहा? AI चैटबॉट का उपयोग करें` | `ಸ್ಕ್ಯಾನ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲವೇ? AI ಚಾಟ್‌ಬಾಟ್ ಬಳಸಿ` | `[ ] Pending` |
| Help Center (`F1`) | `LekhaPro Help Center` | `LekhaPro सहायता केंद्र` | `LekhaPro ಸಹಾಯ ಕೇಂದ್ರ` | `[ ] Pending` |
| First-Run Tour Skip | `Skip tour` | `टूर छोड़ें` | `ಪ್ರವಾಸ ಬಿಟ್ಟುಬಿಡಿ` | `[ ] Pending` |
| Daily Spotlight Dismiss | `Don't show tips` | `सुझाव न दिखाएं` | `ಸಲಹೆಗಳನ್ನು ತೋರಿಸಬೇಡಿ` | `[ ] Pending` |
