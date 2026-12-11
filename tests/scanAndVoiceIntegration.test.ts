import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import {
  analyzeOcrDocumentForCompany,
  answerVoiceQuery,
  listScanDocuments,
  markScanDocumentPosted,
  saveSupplierTemplateFromCorrection,
} from '../electron/engine/scanBridgeEngine';
import { textLinesToOcrDocument } from '../src/services/scanAndVoiceService';

function createMigratedDb() {
  const db = new Database(':memory:');
  const migDir = path.join(process.cwd(), 'electron', 'migrations');
  const files = fs.readdirSync(migDir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
  for (const f of files) {
    db.exec(fs.readFileSync(path.join(migDir, f), 'utf8'));
  }
  return db;
}

describe('Scan & Voice SQLite Integration', () => {
  it('runs migration 037, analyzes a bill, persists scan_documents, and answers voice queries', () => {
    const db = createMigratedDb();
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('scan_documents','supplier_templates')")
      .all() as any[];
    expect(tables.map((t) => t.name).sort()).toEqual(['scan_documents', 'supplier_templates']);

    db.prepare(`INSERT INTO settings (id, company_name, gstin, state, state_code, financial_year_start, financial_year_end, books_beginning_from) VALUES ('current', 'Test Co', '27AAPFU0939F1ZV', 'Maharashtra', '27', '2026-04-01', '2027-03-31', '2026-04-01')`).run();
    db.prepare(`INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status) VALUES ('fy_26_27', 'FY 2026-27', '2026-04-01', '2027-03-31', 'open')`).run();

    const doc = textLinesToOcrDocument(`TAX INVOICE
Supplier: Sri Ganesh Traders
GSTIN: 27AAPFU0939F1ZV
Invoice No: SGT/26-27/0104
Date: 09-12-2026
Description HSN Qty Rate Taxable Amount
PVC Pipe 3917 10 250.00 2500.00 2950.00
Total Taxable Value 2500.00
CGST @ 9% 225.00
SGST @ 9% 225.00
Grand Total 2950.00
Amount in Words: Rupees Two Thousand Nine Hundred Fifty Only`, 'sample.txt');

    const res = analyzeOcrDocumentForCompany(db as any, { fileName: 'sample.txt', doc, today: '2026-12-09' });
    expect(res.scanId).toMatch(/^scan_/);
    expect(res.result.invoices.length).toBe(1);

    const hist = listScanDocuments(db as any);
    expect(hist.length).toBe(1);
    expect(hist[0].fileName).toBe('sample.txt');

    markScanDocumentPosted(db as any, res.scanId, 'vch_test_1');
    const histAfter = listScanDocuments(db as any);
    expect(histAfter[0].status).toBe('posted');
    expect(histAfter[0].voucherId).toBe('vch_test_1');

    const tplRes = saveSupplierTemplateFromCorrection(db as any, {
      supplierKey: '27AAPFU0939F1ZV',
      original: { itemName: 'PVC Pipe' },
      corrected: { itemName: 'PVC Pipe 1inch' },
    });
    expect(tplRes.ok).toBe(true);

    const cashAns = answerVoiceQuery(db as any, { intent: 'QUERY_CASH_BALANCE', asOfDate: '2026-12-09' });
    expect(typeof cashAns.amountPaise).toBe('number');
    db.close();
  });
});
