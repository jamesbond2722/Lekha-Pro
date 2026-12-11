// path: voice-engine/src/intents/correction.ts
import type { ParsedCommand } from './command';
import { extractSlots } from './slots';

export function applyCorrection(previous: ParsedCommand, correctionText: string, today: string): ParsedCommand {
  const fresh = extractSlots(correctionText, today);
  const next: ParsedCommand = { ...previous, slots: { ...previous.slots } };
  let touched = false;

  if (fresh.amount && fresh.amount.value !== null) {
    next.slots.amount = fresh.amount;
    touched = true;
  }
  if (fresh.date && fresh.date.value) {
    next.slots.date = fresh.date;
    touched = true;
  }
  if (fresh.mode && fresh.mode.value) {
    next.slots.mode = fresh.mode;
    touched = true;
  }
  if (fresh.party && fresh.party.value) {
    next.slots.party = fresh.party;
    touched = true;
  }
  if (fresh.narration && fresh.narration.value) {
    next.slots.narration = fresh.narration;
    touched = true;
  }

  next.warnings = touched ? [] : ['Correction did not change any field.'];
  return next;
}
