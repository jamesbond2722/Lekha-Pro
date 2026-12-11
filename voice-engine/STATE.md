# STATE
Project: voice-engine (text side only)
Last session: V3   Date: <fill>

## Files done
src/entities/phonetic.ts           : phoneticKey / phoneticEqual / phoneticSimilarity      : tests UNRUN
src/entities/matchLedger.ts        : matchSpokenParty + reserved group filter             : tests UNRUN
src/confirmCard/confirmCard.ts     : buildConfirmCard (amount/mode/date/canPost)          : tests UNRUN
src/confirmCard/safety.ts          : checkSafety + isForbiddenVoiceAction + VOICE_NEVER_STORES_AUDIO : tests UNRUN
src/confirmCard/queries.ts         : QueryApi contract + answerQuery + formatPaise        : tests UNRUN
tests/phonetic.test.ts             : 30 must-match, 20 must-not-match pairs               : UNRUN
tests/confirm.test.ts              : matchLedger, confirmCard gate, safety, queries       : UNRUN

## Public API
phoneticKey(name): { first; second }
phoneticEqual(a, b): boolean
phoneticSimilarity(a, b): number
matchSpokenParty(text, ledgers, opts?): MatchSpokenPartyResult
buildConfirmCard(cmd, match, today): ConfirmCard
checkSafety(input): SafetyCheckResult
isForbiddenVoiceAction(intent): boolean
answerQuery(cmd, api, ledgerLookup, today): QueryResult
formatPaise(paise): string

## Decisions made
- Phonetic uses a two-key skeleton (first letter + consonants, and consonants only) — matches common Indian name variants and does NOT collapse distinct first consonants.
- Reserved groups (Cash-in-Hand, Bank Accounts, Bank OD, Profit & Loss) are never matched as a voice party.
- Ambiguity threshold = 8 points; below-minimum = 55; missing party is a warn (not a block) because the card still has to render.
- Confirm card 'canPost' is false until: party chosen (if ambiguous), amount not low-confidence, mode chosen, date present, amount below the hard safety limit OR typed confirmation matches.
- Amount above ₹1,00,000 needs a typed confirmation; the card will not unlock without it.
- Any 'low' amount confidence requires a typed amount confirmation.
- Duplicate detection compares (intent, party, amount) within a 2-minute window.
- Voice can NEVER edit, delete, cancel or post an existing voucher. isForbiddenVoiceAction covers those names.
- The engine never stores audio (VOICE_NEVER_STORES_AUDIO constant is exported).
- answerQuery only formats answers; the app supplies the numbers.

## UNVERIFIED
- Phonetic rules for names like 'Sri/Shri', 'Mohammed/Md', 'Krishna/Krsna' are approximations; the 30-pair table in tests/phonetic.test.ts is the acceptance set. Extend with real name pairs from the office.
- The 20 must-not-match pairs are conservative; if a real match is missed, add it to the must-match list and adjust thresholds.
- Query answers use English wording; Hindi/Kannada responses need a native-speaker review.

## Known gaps
- No handling for very short names (<= 2 letters) — phoneticSimilarity returns 0 below 3 letters effectively; add a guard if needed.
- Reserved-group list is small; extend with the app's exact group names.
- 'top N' only understands five/ten/three/digits; extend with spoken Hindi/Kannada counts later.
- Voice receipt/payment drafts route to the normal voucher screen; wiring is Antigravity's task (A7).
- No audio is ever captured or stored by this engine; the app must state this in the UI.

## Contract change requests
(none)

## Test counts (passing / failing / UNRUN)
UNRUN - run with `npx vitest run tests/phonetic.test.ts tests/confirm.test.ts`

## Next session: V0  (test the speech engine on a real PC; not a code batch)
