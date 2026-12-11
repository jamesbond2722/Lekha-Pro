// path: src/fixtures/review.ts
import type { OcrDocument, OcrPage } from '../core/types';

export interface ReviewLine {
  page: number;
  y: number;
  text: string;
}

export function readingOrderText(doc: OcrDocument): ReviewLine[] {
  const out: ReviewLine[] = [];
  for (const page of doc.pages) {
    const groups = groupByY(page);
    for (const g of groups) {
      out.push({ page: page.index, y: g.y, text: g.words.map(w => w.text).join(' ') });
    }
  }
  return out;
}

export function printRedactedReview(doc: OcrDocument): string {
  const lines = readingOrderText(doc);
  return lines.map(l => `[p${l.page + 1} y=${l.y}] ${l.text}`).join('\n');
}

function groupByY(page: OcrPage): { y: number; words: { text: string; x: number }[] }[] {
  const sorted = [...page.words].sort((a, b) => a.y - b.y || a.x - b.x);
  const groups: { y: number; words: { text: string; x: number }[] }[] = [];
  for (const w of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last.y - w.y) <= 3) {
      last.words.push({ text: w.text, x: w.x });
    } else {
      groups.push({ y: w.y, words: [{ text: w.text, x: w.x }] });
    }
  }
  for (const g of groups) g.words.sort((a, b) => a.x - b.x);
  return groups;
}

export function instructionForUser(): string {
  return [
    'How to capture a real bill safely:',
    '1. In LekhaPro, open the developer/support menu and choose "Export fixture" for the bill you want to test.',
    '2. The app saves a redacted OcrDocument JSON with all names, GSTINs, PANs, phones, emails, bank details and PINs replaced.',
    '3. Run the "Review redacted text" tool or open the JSON and skim it. If anything private remains, do not share it and report the miss.',
    '4. Paste the whole JSON (or upload it) into an AI session with the sentence:',
    '   "Here is a real layout my engine got wrong" followed by the specific fields that were wrong.',
    '5. Amounts may or may not be scaled. If they are scaled, they are marked in redactionOptions.scaleAmounts.',
  ].join('\n');
}
