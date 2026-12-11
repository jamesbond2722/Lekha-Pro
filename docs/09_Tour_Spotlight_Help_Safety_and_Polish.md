# Part F: First-Run Tour, Daily Feature Spotlight, Help Center, Safety Net & Polish

## 1. Architecture Overview (Offline, SQLite-Backed, Esc-Stack Safe)
- **100% Offline & Zero Telemetry:** Every tour step, spotlight tip, help topic, and glossary entry is bundled offline (or delivered via signed `.lekhapack` updates). Zero network requests are ever made.
- **Zero `localStorage`:** All guidance state (`tourStatus`, `lastStepId`, `remindCount`, `lastSpotlightDate`, `seenTipIds`, `consecutiveDismissals`, `tipsEnabled`) persists in SQLite `app_settings` (`electron/db/queries/appSettingsQueries.ts`).
- **Polite Interruption Rules:** Never opens over a lock screen, an active modal, or a half-typed voucher. Always closes on `Esc` via `ModalShell.tsx` and returns focus cleanly.
- **Dynamic Values Only:** Help, tour, and spotlight texts never hard-code tax limits or keyboard shortcuts; shortcuts resolve from `src/shortcuts/shortcutMap.ts` and statutory values resolve from the Statutory Master register.

---

## 2. First-Run Product Tour (`F1`) & Daily Feature Spotlight (`F2`)
- **First-Run Tour (`src/content/tourRegistry.ts` + `src/components/guide/CoachmarkEngine.tsx`):**
  - 11 concise steps covering: Welcome & Skip, Home & Needs Attention, Gateway & Sidebar, Create Voucher, Keyboard Basics (Arrows, Enter, Esc, Space marks, `F1`), Reports & One Export Menu, Global Search (`Ctrl+K`), GST & Compliance Calendar, Smart Tools (Scan Bill, Voice, AI Chatbot JSON, Ready to File, Why Is This Number), Data Safety (Backup Light & Statutory Updates), and Help Center.
  - Skippable at every step via **Skip tour** button, `Esc`, or close icon without confirmation friction; steps for disabled Company Features or inapplicable entity types are skipped automatically.
- **Daily Feature Spotlight (`src/services/dailySpotlightEngine.ts`):**
  - Shown at most **once per local calendar day** after Home is idle (never on Day 1 when the tour runs).
  - Priority queue: `(1)` Data-safety backup nudge -> `(2)` Upcoming statutory due date -> `(3)` What's New after update -> `(4)` Rotating offline library of **60 feature tips**.
  - Three consecutive dismissals gently offer to disable daily tips (`Configure > General > Daily tips`).

---

## 3. Context-Aware Help Center (`F3`) & Safety Net (`F4`–`F5`)
- **`F1` = Context-Aware Help Center (`src/components/help/HelpCenterView.tsx` & `src/content/help/helpTopicsRegistry.ts`):** Opens directly to the topic matching the active screen (`dashboard`, `vouchers`, `daybook`, `gst_hub`, `scan_bill`, `voice`, `fixed_assets`, `year_end_closing`, `statutory_updates`) in English (`en`), Hindi (`hi` — *"draft, owner to review"*), or Kannada (`kn` — *"draft, owner to review"*).
- **`Ctrl+/` = Keyboard Shortcuts Cheat-Sheet:** Dedicated shortcut overlay and tab inside Help Center.
- **Safety Net (`F4`–`F5`):** Per-tab `ErrorBoundary` + `ErrorFallback` (delivered in Phase 1B), SQLite voucher draft auto-recovery (`draftRecoveryEngine.ts`), Status Bar **Data Safety Light** + `ExitConfirmModal` backup prompt, zero native `window.confirm`/`alert`/`prompt`, and shared `ToastContainer` + `EmptyState` (delivered in Phase 2A).
- **Practice Company (`F7`):** Uses the exact same deterministic dataset as the D1 Golden Company (`goldenCompanySeed.ts`), clearly badged as `PRACTICE COMPANY` in the header, and resettable with one click.

---

## 4. Modern Polish Decisions (`PL1`–`PL22` — One Idea, One Home)

| ID | Polish Item | Decision | Overlaps With | Target Home | Effort |
|---|---|---|---|---|---|
| `PL1` | Actionable Command Palette (`new sales invoice`, `backup now`, recent & ranked) | **Add** | App Shell Go-To | `GoToModal.tsx` + `goToOptions.ts` | M |
| `PL2` | Right-click row context menus mirroring keyboard actions | **Add** | `K4` mouse parity | `KeyboardList.tsx` + `PopoverMenu.tsx` | S |
| `PL3` | Drag-and-drop file routing anywhere on window (bill, XML, `.lekhapack`, CSV) | **Add** | Parts B & C import | `windowIpc.cjs` + `GatewayLayout.tsx` | M |
| `PL4` | Keycap hints on buttons & tooltips (on hover and when `Alt` held) | **Keep** | Design System | `src/components/ui/Keycap.tsx` (Phase 2A) | S |
| `PL5` | Branded startup splash & workspace tab restoration | **Add** | App Shell | `electron/main.cjs` + `useWorkspaceTabs.ts` | S |
| `PL6` | Skeleton loaders & `120–180ms` reduced-motion-aware transitions | **Keep** | Design System | `src/components/ui/Skeleton.tsx` (Phase 2A) | S |
| `PL7` | Calm saved indicator & next-step toast after save/post/export | **Keep** | `F5` Feedback | `ToastContainer.tsx` (Phase 2A) | S |
| `PL8` | Smart defaults & remember last used (date, godown, bank) | **Add** | Voucher Entry | `companyPrefsEngine.ts` | S |
| `PL9` | Smart number & date typing (`5` -> 5th of month, `2 lakh`, `1.5k`) | **Keep** | Formatters | `dateParser.ts` + `numericInputHelpers.ts` | S |
| `PL10` | Inline ledger/item quick-create inside voucher entry (`Alt+C`) | **Keep** | Voucher Entry | `VoucherView.tsx` | S |
| `PL11` | Inline calculator (`Alt+C` / `=` inside amount inputs) | **Add** | `calculatorEngine.ts` | `NumericTextInput.tsx` | S |
| `PL12` | Settings search box on Configure & Company Features | **Add** | Go-To index | `ConfigureView.tsx` + `FeaturesView.tsx` | S |
| `PL13` | Recent & pinned reports on Home dashboard | **Add** | `D6` Owner view | `DashboardView.tsx` + `savedViewsEngine.ts` | S |
| `PL14` | Bell / Needs-Attention centre with badge count | **Merge** | `D6` Needs Attention | `DashboardView.tsx` (single home) | M |
| `PL15` | Auto theme (follow OS light/dark) & remembered window bounds | **Add** | Theme layer | `applyTheme.ts` + `electron/main.cjs` | S |
| `PL16` | Auto-lock after idle with quick unlock (`Ctrl+L`) | **Keep** | `H1` Security | `authEngine.ts` + `LockScreen` | S |
| `PL17` | Print preview, one-click PDF, share summary & UPI QR | **Merge** | `D3` Receivable follow-up | `voucherShareHelper.ts` + `fileSaveHelper.ts` | M |
| `PL18` | Column resize, reorder, show/hide saved per user & report | **Merge** | Part A item 12 Save View | `savedViewsEngine.ts` + `DataTable.tsx` | M |
| `PL19` | Accessibility pass (focus rings, `aria-label`, 100–150% text, Indic line-height) | **Add** | Design System | `themes.css` + `contrast.ts` | M |
| `PL20` | "Report a problem" button generating anonymized diagnostics ZIP | **Merge** | `D8` Support file | `supportAndUpdate.ts` + `HelpCenterView.tsx` | S |
| `PL21` | Consistent Lucide icon set & clean inline SVG empty illustrations | **Keep** | `F5` EmptyState | `src/components/ui/EmptyState.tsx` | S |
| `PL22` | Undo for non-accounting UI actions (row marks, filters, column changes) | **Add** | `K1` Selection Tray | `useRowMarking.ts` + `savedViewsEngine.ts` | S |

---

## 5. 17-Layer Impact Map (`L1`–`L17`)

| File | Layer | Concept | Decision | Reason |
|---|---|---|---|---|
| `src/components/guide/CoachmarkEngine.tsx` | L1 | Offline Coachmark/Spotlight overlay | CHANGE (NEW) | Single overlay for Tour (`F1`) & Spotlight (`F2`) |
| `src/components/help/HelpCenterView.tsx` | L1 | Context-aware `F1` Help Center | CHANGE (NEW) | Replaces shortcuts-only `F1` popup |
| `src/components/onboarding/WelcomeScreen.tsx` | L1 | First-run tour & Practice Company trigger | VERIFY | Offers `[Start tour] [Skip] [Practice company]` |
| `src/content/tourRegistry.ts` | L2 | 11-step Tour definition registry | CHANGE (NEW) | Feature- & entity-filtered tour steps |
| `src/content/help/helpTopicsRegistry.ts` | L2 | Multilingual Help Center content | CHANGE (NEW) | `en`, `hi`, `kn` topics without hard-coded limits |
| `src/services/dailySpotlightEngine.ts` | L2 | Once-a-day Spotlight & 60 tips | CHANGE (NEW) | Priority rules & 3-dismissal auto-offer |
| `src/shortcuts/ribbonShortcuts.ts` | L3 | `F1` -> Help Center, `Ctrl+/` -> Shortcuts | VERIFY | Separates Help (`F1`) from Shortcuts (`Ctrl+/`) |
| `electron/db/queries/appSettingsQueries.ts` | L4/L6 | SQLite persistence for tour & spotlight | KEEP | Zero `localStorage`; stored in `app.db` `app_settings` |
| `src/i18n/LanguageContext.tsx` | L13 | `en`, `hi`, `kn` dictionaries | VERIFY | All Help/Tour strings translated |
| `src/theme/themes.css` | L14 | 5 semantic themes | KEEP | Coachmark & Help use `--surface`, `--accent`, `--fg` |
| `tests/phase7aChatbotVoiceTourAndHelp.test.ts` | L16 | Vitest verification suite | CHANGE (NEW) | Tests Tour, Spotlight, Help, Chatbot, Scan & Voice |
| `docs/09_Tour_Spotlight_Help_Safety_and_Polish.md` | L17 | Part F specification & `PL1`–`PL22` | CHANGE (NEW) | Complete Part F design & decisions |
