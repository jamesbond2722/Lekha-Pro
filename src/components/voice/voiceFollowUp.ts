import type { ParsedCommand } from '../../../voice-engine/src/intents/command';
import { parseIndianSpokenAmount } from '../../../voice-engine/src/numberWords/indianSpeech';

export function mergeVoiceFollowUp(previousCommandText: string | null, currentText: string): string {
  const cur = currentText.trim();
  if (!previousCommandText || !cur) return cur;
  const lower = cur.toLowerCase();

  // Period follow-up: "and last month?", "what about today?", "this month"
  if (/^(?:and\s+|what\s+about\s+)?(today|yesterday|this month|last month|this week|last week|this year|last year)\??$/i.test(lower)) {
    const periodMatch = lower.match(/(today|yesterday|this month|last month|this week|last week|this year|last year)/i);
    if (periodMatch) {
      const stripped = previousCommandText
        .replace(/\b(today|yesterday|this month|last month|this week|last week|this year|last year)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      return `${stripped} ${periodMatch[1]}`;
    }
  }

  // Amount correction follow-up: "make it 6000", "change amount to 5000", "actually 7500"
  const amtMatch = lower.match(/^(?:make\s+it|change\s+(?:amount\s+)?to|actually|no\s+wait)\s+(.+)$/i);
  if (amtMatch) {
    const parsed = parseIndianSpokenAmount(amtMatch[1]);
    if (parsed.paise !== null && parsed.paise > 0) {
      const rupees = (parsed.paise / 100).toString();
      const replaced = previousCommandText.replace(/\b\d+(?:,\d{2,3})*(?:\.\d+)?\b/, rupees);
      if (replaced !== previousCommandText) return replaced;
      return `${previousCommandText} ${rupees}`;
    }
  }

  // Party filter follow-up: "only Sample Customer A", "for Sample Customer A"
  const partyMatch = lower.match(/^(?:only|for)\s+([a-z][a-z0-9 .&'-]+)$/i);
  if (partyMatch) {
    return `how much does ${partyMatch[1].trim()} owe`;
  }

  return cur;
}

export function isVoiceConfirmPhrase(text: string, cmd: ParsedCommand): boolean {
  if (cmd.intent === 'CONFIRM_WORDS') return true;
  return /^(?:yes|haan|ha|confirm|ok|okay|open\s+draft)$/i.test(text.trim());
}
