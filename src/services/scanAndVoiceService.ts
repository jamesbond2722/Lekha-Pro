import { runDbQuery } from './dbBridge';
import type { OcrDocument, OcrPage, Word } from '../../scan-engine/src/core/types';

export async function analyzeScannedDocument(fileName: string, doc: OcrDocument, today?: string) {
  return runDbQuery<any>('scan:analyze', { fileName, doc, today });
}

export async function fetchScanHistory() {
  return runDbQuery<any[]>('scan:list');
}

export async function markScanPosted(scanId: string, voucherId: string) {
  return runDbQuery<{ ok: boolean }>('scan:markPosted', { scanId, voucherId });
}

export async function saveScanSupplierTemplate(supplierKey: string, original: any, corrected: any) {
  return runDbQuery<{ ok: boolean }>('scan:saveTemplate', { supplierKey, original, corrected });
}

export async function saveScanItemAliasMapping(input: {
  supplierGstin?: string;
  rawText: string;
  targetKind: 'stock' | 'ledger';
  targetId: string;
  targetName: string;
}) {
  return runDbQuery<{ ok: boolean }>('scan:saveAlias', input);
}

export async function listScanItemAliasesMapping(supplierGstin?: string) {
  return runDbQuery<Array<{
    id: string;
    supplierGstin: string;
    rawText: string;
    normalizedText: string;
    targetKind: 'stock' | 'ledger';
    targetId: string;
    targetName: string;
    useCount: number;
  }>>('scan:listAliases', { supplierGstin });
}

export async function fetchVoiceContext(today?: string) {
  return runDbQuery<any>('voice:context', { today });
}

export interface VoiceQueryParams {
  intent: string;
  partyLedgerId?: string;
  itemQuery?: string;
  period?: string;
  count?: number;
  asOfDate?: string;
}

export interface VoiceQueryReply {
  amountPaise: number;
  label: string;
  unitText?: string;
  rows?: Array<{ name: string; paise: number }>;
}

export async function executeVoiceQuery(params: VoiceQueryParams) {
  return runDbQuery<VoiceQueryReply>('voice:query', params);
}

export function textLinesToOcrDocument(rawText: string, fileName = 'pasted-bill.txt'): OcrDocument {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const words: Word[] = [];
  let y = 40;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      y += 22;
      continue;
    }
    const tokens = trimmed.split(/\s+/);
    let x = 40;
    for (const tok of tokens) {
      const w = Math.max(24, tok.length * 9);
      words.push({ text: tok, x, y, w, h: 14 });
      x += w + 12;
    }
    y += 24;
  }
  const page: OcrPage = {
    index: 0,
    width: 1200,
    height: Math.max(1600, y + 80),
    words,
  };
  return {
    id: `doc_${Date.now()}`,
    fileName,
    fileHash: `text_${rawText.length}_${Date.now()}`,
    source: 'pdf-text',
    pages: [page],
  };
}
