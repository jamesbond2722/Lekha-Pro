# Phase 7A: AI Chatbot Bill Intake, Scan & Voice Upgrades, First-Run Tour, Daily Spotlight, Help Center & Roadmap

## Overview
Phase 7A delivers **Part C** ("Scan with any AI chatbot"), **Part A (`S1`, `VO1`, `VO2`)** Scan Bill & Voice Assistant upgrades, **Part F (`F1`–`F7`, `PL1`–`PL22`)** First-Run Tour, Daily Feature Spotlight, Context-Aware Help Center, Safety Net & Polish decisions, and **Part D (`D1`–`D9`, `G9`)** ranked Feature Roadmap.

## Included Files (15 Files)
1. `PHASE_7A_INDEX.md` — Phase 7A manifest, architecture summary, and `<300`-line verification.
2. `docs/04_Bill_JSON_Schema_and_Chatbot_Prompt.md` — Part C `LekhaPro Bill JSON` schema, privacy notice, copy-ready English & Hindi prompts, and worked sample replies.
3. `src/shared/billJsonSchema.ts` — Versioned TypeScript contract (`schemaVersion: "1.0"`), decimal-to-integer-paise / `qty_milli` converters, and prompt generator (`<300` lines).
4. `scan-engine/src/adapters/chatbotBillParser.ts` — Untrusted chatbot JSON extractor & repairer (strips prose/fences, smart quotes, trailing commas, Indian comma numbers) + GSTIN/HSN/FY/totals validator (`<300` lines).
5. `src/components/voice/audioMath.ts` — Raises `MAX_RECORD_MS` from `20000` to `120000` (2 minutes) and adds final-15s countdown helper (`<300` lines).
6. `voice-engine/src/intents/guidedDraftFlow.ts` — Greetings, help, navigation, and Journal/Sales/Purchase/Contra intents, step-by-step guided voucher drafting, and company-aware `"did you mean…"` suggestions (`<300` lines).
7. `scan-engine/src/extract/supplierAndLineGuard.ts` — Fixes Scan Bill `S1` defects: prefers `"Party's Name"` over masthead, filters email/address rows, suppresses tax on zero lines, humanizes internal field labels, and validates FY invoice dates (`<300` lines).
8. `docs/09_Tour_Spotlight_Help_Safety_and_Polish.md` — Complete Part F specification (`F1`–`F7`), `Keep`/`Add`/`Reject` decisions with overlap merges for `PL1`–`PL22`, Practice Company (`F7`), and 17-layer Impact Map.
9. `src/components/guide/CoachmarkEngine.tsx` — Shared offline Coachmark & Spotlight overlay component with Esc stack handling, reduced-motion support, and focus restoration (`<300` lines).
10. `src/content/tourRegistry.ts` — 11-step skippable First-Run Product Tour (`F1`) filtered by active Company Features and entity type (`<300` lines).
11. `src/services/dailySpotlightEngine.ts` — Once-a-day Feature Spotlight selector (`F2`) with 60 offline tips, priority rules (backup/compliance/what's-new/rotating), and 3-dismissal auto-offer (`<300` lines).
12. `src/components/help/HelpCenterView.tsx` — Context-aware (`F1`) Help Center UI with screen topic auto-selection, search, shortcuts tab (`Ctrl+/`), glossary, and offline diagnostics trigger (`<300` lines).
13. `src/content/help/helpTopicsRegistry.ts` — Offline Help Center registry in English (`en`), Hindi (`hi` — *"draft, owner to review"*), and Kannada (`kn` — *"draft, owner to review"*) (`<300` lines).
14. `docs/05_Feature_Ideas_Roadmap.md` — Ranked Part D (`D1`–`D9`) and Part G (`G9`) feature roadmap with reused engines, effort, risk, and release phasing.
15. `tests/phase7aChatbotVoiceTourAndHelp.test.ts` — Vitest suite verifying untrusted chatbot JSON repair & integer-paise conversion, Scan `S1` guards, 2-minute Voice & guided Journal drafting, 11-step Tour filtering, Daily Spotlight frequency/dismissal rules, and Help Center `en`/`hi`/`kn` coverage (`<300` lines).
