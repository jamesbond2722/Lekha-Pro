import type { OcrDocument } from '../../../scan-engine/src/core/types';

/** Turns the text of an OCR JSON file into an OcrDocument, or throws a plain-language error. */
export function parseOcrJson(text: string): OcrDocument {
  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This JSON file could not be read. Please check that it is a valid OCR JSON export.');
  }
  const doc = parsed && typeof parsed === 'object' && parsed.doc ? parsed.doc : parsed;
  if (!doc || typeof doc !== 'object' || !Array.isArray(doc.pages)) {
    throw new Error('This JSON file is not an OCR bill export (it has no pages).');
  }
  return doc as OcrDocument;
}
