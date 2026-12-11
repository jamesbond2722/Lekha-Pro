// path: src/fixtures/capture.ts
import type { OcrDocument, Field } from '../core/types';
import { redactDocument, type RedactOptions } from './redact';

export interface CaptureTruth {
  supplier: string;
  invoiceNo: string;
  invoiceDate: string;
  grandTotalPaise: number;
}

export interface FixtureFile {
  version: 1;
  capturedAt: string;
  redactionOptions: RedactOptions;
  doc: OcrDocument;
  truth?: CaptureTruth;
}

export function captureFixture(
  doc: OcrDocument,
  truth?: CaptureTruth,
  opts: RedactOptions = {},
): { fixture: FixtureFile; jsonText: string } {
  const redacted = redactDocument(doc, opts);
  const fixture: FixtureFile = {
    version: 1,
    capturedAt: new Date(0).toISOString(),
    redactionOptions: opts,
    doc: redacted.doc,
    truth,
  };
  return { fixture, jsonText: JSON.stringify(fixture, null, 2) };
}

export function parseFixture(jsonText: string): FixtureFile {
  const f = JSON.parse(jsonText) as FixtureFile;
  if (f.version !== 1) throw new Error('Unsupported fixture version: ' + f.version);
  return f;
}

export function truthFromFields(
  supplier: Field<string>,
  invoiceNo: Field<string>,
  invoiceDate: Field<string>,
  grandTotal: Field<number>,
): CaptureTruth {
  return {
    supplier: supplier.value ?? '(unknown)',
    invoiceNo: invoiceNo.value ?? '(unknown)',
    invoiceDate: invoiceDate.value ?? '1970-01-01',
    grandTotalPaise: grandTotal.value ?? 0,
  };
}
