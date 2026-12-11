# Part D & Part G9: Ranked Feature Ideas & Modular Add-On Roadmap

## 1. Guiding Principles
- Every feature builds on existing engines in `electron/engine/*` (never duplicating business logic).
- Every screen uses shared UI primitives (`DataTable`, `Toolbar`, `EmptyState`, `ToastContainer`), semantic theme tokens across all 5 themes, `en`/`hi`/`kn` translations, and `shortcutMap.ts`.
- Modules declare capabilities via `ModuleManifest` (`src/shared/moduleManifest.ts`, delivered in Phase 4B) and write exclusively through vetted engine APIs.

---

## 2. Ranked Roadmap (`D1`–`D9` & `G9`)

| Rank | ID | Feature Name | Target User | Reused Code / Engine | Effort | Risk | Phase |
|---|---|---|---|---|---|---|---|
| 1 | `D1` | **Golden Test Company & Start-Up Integrity Guard** | Owner & QA | `goldenCompanySeed.ts` (Phase 1B), `autoBackupEngine.ts`, `restoreEngine.ts`, `StatusBar.tsx` | S | Low | Phase 1B / Gate |
| 2 | `D2` | **"Ready to File?" Pre-Filing Cockpit (GST, TDS & Year-End)** | Business Owner & CA | `gstHealthCheckEngine.ts`, `gstVarianceEngine.ts`, `gstr2bMatchCore.ts`, `complianceEngine.ts`, `depreciationSuggestionProvider.ts` | M | Low | Release 1.1 |
| 3 | `D3a` | **One Drafts Inbox (Scan + Voice + AI Chatbot JSON)** | Accountant | `scanBridgeEngine.ts`, `chatbotBillParser.ts`, `guidedDraftFlow.ts`, `draftRecoveryEngine.ts` | S | Low | Release 1.1 |
| 4 | `D3b` | **Duplicate Bill Warning & Smart Voucher Suggestions** | Accountant | `voucherControls.ts`, `priceListEngine.ts`, `hsnDirectoryEngine.ts` | S | Low | Release 1.1 |
| 5 | `D6a` | **"Needs Attention" Centre & Statutory Compliance Calendar** | Business Owner | `ComplianceCalendarView.tsx`, `statutoryMasterEngine.ts`, `depreciationSuggestionProvider.ts` | S | Low | Release 1.1 |
| 6 | `D7` | **Easy First Days, Practice Company & Accessibility Pass** | New Users | Built directly on Part F (`CoachmarkEngine.tsx`, `tourRegistry.ts`, `dailySpotlightEngine.ts`, `HelpCenterView.tsx`, `goldenCompanySeed.ts`, `glossary.ts`, Indic typography & high-contrast checks) | S | Low | Phase 7A |
| 7 | `D4` | **"Why Is This Number What It Is?" Report Explainer** | Business Owner & CA | `ReadOnlyVoucherView.tsx` (Phase 3A), `ledgerStatementEngine.ts`, `bsBucketClassifier.ts` | M | Low | Release 1.2 |
| 8 | `D3c` | **Receivable Ageing Reminders, UPI QR & Party Confirmation PDF** | Business Owner | `billTrackingEngine.ts`, `voucherShareHelper.ts`, `xlsxWriter.ts` | M | Low | Release 1.2 |
| 9 | `D3d` | **Bank Statement Import with Auto-Matching UI** | Accountant | `statementAutoMatch.ts`, `reconciliationEngine.ts`, `PathPickerModal.tsx` | M | Medium | Release 1.2 |
| 10 | `D5a` | **CA / Auditor Read-Only Mode & "Send to CA" Bundle** | CA Firm | `auditorPackEngine.ts`, `authEngine.ts`, `FixedAssetScheduleView.tsx` | M | Low | Release 1.2 |
| 11 | `D5b` | **Previous-Software vs LekhaPro Migration Reconciliation Report** | Business Owner & CA | `importVerificationEngine.ts`, `tallyImportEngine.ts` (UI label: *"Legacy Software Comparison"*) | S | Low | Release 1.2 |
| 12 | `G9-2` | **Year-End Provision for Income Tax Suggestion Provider** | Company / Firm | `suggestionEngine.ts` (Phase 6B), `incomeTaxComputationEngine.ts` | S | Low | Release 1.2 |
| 13 | `D6b` | **Cash-Flow Forecast & Customer/Item Margin Analytics** | Business Owner | `ratioAndCashFlowEngine.ts`, `movementAnalysisEngine.ts` (Phase 3B), `reorderAndAnalyticsEngine.ts` | M | Low | Release 1.3 |
| 14 | `D5c` | **Maker-Checker Voucher Approval Workflow** | Growing Business | `companyUsersEngine.ts`, `authCompanyAccess.ts`, `voucherControls.ts` | L | Medium | Release 1.3 |
| 15 | `D8a` | **Anonymized Support Diagnostics Bundle (Zero Accounting Data)** | Owner Support | `supportAndUpdate.ts`, `crashReporter.cjs`, `HelpCenterView.tsx` | S | Low | Release 1.3 |
| 16 | `D8b` | **Offline Signed Software & Optional Licence Pack Loader** | Owner Distribution | `lekhapackVerifier.ts` (Phase 5A), `node:crypto` Ed25519/RSA verification | M | Medium | Release 1.3 |
| 17 | `G9-3` | **Accrued/Prepaid Expenses, Doubtful Debts & Auto-Reversing Journals** | CA Firm | `suggestionEngine.ts`, `recurringRunner.ts`, `billTrackingEngine.ts` | M | Medium | Release 2.0 |

---

## 3. Triage of Unwired Backend Operations (`D9`)
1. **Expose with Screen (`Needs Screen`):** `auditorPackEngine.ts` (wire to Tools ▸ Send to CA), `gstHealthCheckEngine.ts` (wire to Ready-to-File cockpit), `statementAutoMatch.ts` (wire to Banking ▸ Auto-Match), and `supportAndUpdate.ts` (wire to Help ▸ About & Support).
2. **Keep Internal (`Internal Engine Helper`):** `canonicalJson.ts`, `withAudit.ts`, `voucherGstAttribution.ts`, and `bsBucketClassifier.ts` — called by domain engines and tested directly via Vitest.
3. **Retire / Consolidate (`Remove Duplicate`):** Legacy un-typed CSV string export helpers superseded by `registerExportBuilders.ts` + `xlsxWriter.ts` (Phase 4A).

---

## 4. Concrete Engine & Screen Contracts for Top-Ranked `D2` & `D3` Deliverables

### 4.1 `D2` — "Ready to File?" Pre-Filing Cockpit (`electron/engine/tax/readyToFileEngine.ts` + `ReadyToFileView.tsx`)
```ts
export type ReadyCheckStatus = 'pass' | 'warning' | 'fail';

export interface ReadyToFileCheckItem {
  id: string;
  domain: 'GST' | 'TDS' | 'INVENTORY' | 'BOOKS' | 'YEAR_END';
  title: string;
  status: ReadyCheckStatus;
  affectedCount: number;
  amountAtRiskPaise: number;
  plainExplanation: string;
  targetView: string;
  targetParams?: Record<string, string>;
}

export interface ReadyToFileReport {
  periodLabel: string;
  generatedAt: string;
  overallReady: boolean;
  items: ReadyToFileCheckItem[];
}
```
- **Aggregates:** `gstHealthCheckEngine.ts` (missing/short HSN, invalid GSTINs), `gstr2bMatchCore.ts` (2B vs books gaps), `voucher_itc_decisions` (`pending_ca_review` count), `exceptionReportsEngine.ts` (negative stock, unbalanced/suspense rows), `tdsCalculationEngine.ts` (undeducted TDS), `depreciationSuggestionProvider.ts` (unbooked depreciation near year end), and `complianceEngine.ts` (overdue MSME 45-day bills & cash-limit checks).

### 4.2 `D3` — Unified Drafts Inbox (`electron/engine/vouchers/draftsInboxEngine.ts` + `DraftsInboxView.tsx`)
```ts
export type DraftSourceKind = 'scan_ocr' | 'chatbot_json' | 'voice_guided' | 'crash_recovery';

export interface UnifiedDraftRecord {
  id: string;
  source: DraftSourceKind;
  voucherType: string;
  partyName: string;
  invoiceNumber?: string;
  voucherDate: string;
  totalPaise: number;
  warningCount: number;
  createdAt: string;
  payloadJson: string;
}
```
- **Flow:** Every Scan Bill, AI Chatbot JSON import, Voice-guided draft, and auto-saved recovery snapshot lands in one sortable **Drafts Inbox** (`Gateway ▸ Vouchers ▸ Drafts Inbox`). Clicking **Review & Post** opens the voucher in `VoucherView` (running the standard ITC & Capital Goods checks before `postVoucher`). Nothing ever posts silently.
