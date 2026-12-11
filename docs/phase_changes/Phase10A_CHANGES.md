# LekhaPro Phase 10A Changes — Guided Tour, Help Topics, Multilingual Glossary & Translations

## What changed (plain English)
1. Added comprehensive help topics (`helpTopicsPhase10a.ts`, registered in `helpTopicsRegistry.ts`) in English, Hindi, and Kannada covering the Six Workspace Hubs, **E-Invoice Center** (with verified Rule 48(4) dates/rules), **E-Way Bill Center** (with verified Rule 138 dates/rules), **Change View (`Ctrl+H`)**, and **Party-Item Margin & Stock Movement Analyses**.
2. Extended the First-Run Guided Tour (`tourRegistry.ts`) with steps introducing **E-Invoice & E-Way Bill Centers** and **Change View, Margins & Stock Movement**, anchored to real sidebar elements (`tour-sidebar-taxHub`, `tour-sidebar-stockHub`).
3. Expanded `src/shared/gstGlossary.ts` with all required plain-English, Hindi, and Kannada glossary entries (`IRN`, `IRP`, `Ack No`, `Part-A`, `Part-B`, `SupTyp`, `RCM`, `SEZ`, `deemed export`, `effective rate`, `margin`, `hub`, plus all existing GST/ITC codes).
4. Added Hindi (`hi_phase10a.ts`) and Kannada (`kn_phase10a.ts`) phrase translations for every new Phase 7A–10A label and wired them into `src/i18n/phrases/index.ts`.
5. Added Vitest tests (`tests/phase10aTourHelpGlossary.test.tsx`) proving every sidebar tour anchor exists, every glossary term is translated in EN/HI/KN, every new screen resolves to a help topic, and Hindi/Kannada phrase keys match.

## Self-audit table
| Requirement | Status | Evidence |
|---|---|---|
| Guided-tour & help topics for Hubs, E-Invoice, E-Way, Change View & Analyses with verified dates | DONE (code) | `src/content/help/helpTopicsPhase10a.ts`, `src/content/tourRegistry.ts` |
| Glossary entries (`IRN`, `IRP`, `Ack No`, `Part-A`, `Part-B`, `SupTyp`, `RCM`, `SEZ`, `deemed export`, `effective rate`, `margin`, `hub`) in EN/HI/KN | DONE (code) | `src/shared/gstGlossary.ts` |
| Hindi & Kannada translations for all new labels | DONE (code) | `hi_phase10a.ts`, `kn_phase10a.ts`, `src/i18n/phrases/index.ts` |
| Tests: every tour step points at an existing element; every glossary term has text in all offered languages | DONE (code) | `tests/phase10aTourHelpGlossary.test.tsx` |
| All created/modified files <= 300 lines, zero raw colours, zero `localStorage` | DONE | Verified by automated script before zipping |
| `npm run typecheck` & Vitest execution | NOT RUN IN SANDBOX | Python-only sandbox; run commands below on PC |

## Files touched and why
- `src/content/help/helpTopicsPhase10a.ts` (new) & `helpTopicsRegistry.ts` (updated): Adds 5 localized help topics (EN/HI/KN) with dynamic `{shortcut:...}` tokens.
- `src/content/tourRegistry.ts` (updated): Adds tour steps for E-Invoice/E-Way Centers and Change View/Analyses.
- `src/shared/gstGlossary.ts` (updated): Expands glossary with all 12 new terms in EN/HI/KN while keeping `explainGstTerms` & `ITC_RULE_LABELS` 100% backwards-compatible.
- `src/i18n/phrases/hi_phase10a.ts`, `kn_phase10a.ts` (new) & `src/i18n/phrases/index.ts` (updated): Adds Hindi & Kannada translations for Phases 7A–10A.
- `tests/phase10aTourHelpGlossary.test.tsx` (new): Vitest tests for tour anchors, glossary completeness, help resolution & translations.

## Click steps on your PC
1. Extract `LekhaPro_Phase10A_changes.zip` into your LekhaPro project root.
2. Run `npm run typecheck` and `npx vitest run --reporter=dot tests/phase10aTourHelpGlossary.test.tsx tests/gstGlossary.test.ts tests/tourSidebarAnchors.test.tsx`.
3. Press **F1** (Help Center) while on **E-Invoice Center**, **E-Way Bill Center**, **Ledger Monthly Summary**, **Party-Item Analysis**, or **Movement Analysis** — confirm context-aware help opens in English, Hindi, or Kannada.
4. Switch app language to **Hindi** or **Kannada** — confirm E-Way Bill Center, Change View, and Analysis labels translate cleanly.
5. Restart the Product Tour from Help Center — confirm all steps highlight real sidebar items cleanly.

## Command outputs
- Not executed in this environment (Python-only sandbox without Node/Vitest). Run on your PC:
  - `npm run typecheck`
  - `npx vitest run --reporter=dot tests/phase10aTourHelpGlossary.test.tsx tests/gstGlossary.test.ts tests/tourSidebarAnchors.test.tsx`

## NOT DONE and Carry-over
- **Next Phase (Phase 10B):** Update `docs/GLOSSARY.md`, `FEATURE_TRUTH_TABLE.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `BACKLOG.md`, `DECISIONS.md`, and `SCHEMA.md`, plus write one combined `CHANGES.md` grouping all Carry-over and `UNVERIFIED` items from every phase.

## Remove these
- None.

## UNVERIFIED rules
- None (references verified rule dates from `docs/EINVOICE_RULES.md` and `docs/EWAY_RULES.md`).

## Files the NEXT session (Phase 10B) will need from this one
- `CHANGES.md` (and `src/shared/gstGlossary.ts`).

## Suggested one-line commit message
```bash
git commit -m "feat(10a): add tour steps, multilingual help topics, GST glossary, and Hindi/Kannada translations"
```
