// path: src/fixtures/redact.ts
import type { OcrDocument, OcrPage, Word } from '../core/types';
import { validateGstin, gstinCheckChar } from '../gst/gstin';

export interface RedactOptions {
  seed?: number;
  scaleAmounts?: boolean;
  protectedStrings?: string[];
}

export interface RedactResult {
  doc: OcrDocument;
  mapping: {
    names: Record<string, string>;
    gstins: Record<string, string>;
    pans: Record<string, string>;
    phones: Record<string, string>;
    emails: Record<string, string>;
    accounts: Record<string, string>;
    ifsc: Record<string, string>;
    pins: Record<string, string>;
  };
}

const FIRST_NAMES = ['Asha', 'Vikram', 'Meera', 'Rahul', 'Priya', 'Kiran', 'Nisha', 'Arjun', 'Sneha', 'Rohit'];
const LAST_NAMES = ['Sharma', 'Iyer', 'Reddy', 'Patel', 'Nair', 'Rao', 'Kumar', 'Menon', 'Joshi', 'Gupta'];
const COMPANY_SUFFIX = ['Traders', 'Enterprises', 'Industries', 'Suppliers', 'Agencies', 'Distributors'];

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function redactDocument(doc: OcrDocument, opts: RedactOptions = {}): RedactResult {
  const rand = mulberry32(opts.seed ?? 42);
  const map = emptyMapping();
  const nameCache = new Map<string, string>();
  const gstinCache = new Map<string, string>();
  const panCache = new Map<string, string>();
  const phoneCache = new Map<string, string>();
  const emailCache = new Map<string, string>();
  const accountCache = new Map<string, string>();
  const ifscCache = new Map<string, string>();
  const pinCache = new Map<string, string>();

  const protectedTokens = (opts.protectedStrings ?? [])
    .flatMap(s => [s, ...s.split(/\s+/)])
    .filter(s => s.trim().length > 3);

  const COMPANY_END = /^(?:Pvt\.?|Private|Ltd\.?|Limited|LLP|Traders|Enterprises|Industries|Suppliers|Agencies|Distributors)$/i;
  const pages = doc.pages.map(page => {
    const words = page.words.map(w => ({ ...w }));
    // Pre-pass: redact 2-word company names split across adjacent tokens on the same line
    for (let i = 0; i < words.length - 1; i++) {
      const a = words[i];
      const b = words[i + 1];
      if (Math.abs(a.y - b.y) <= 4 && COMPANY_END.test(b.text.trim()) && /^[A-Z][a-zA-Z&.-]+$/.test(a.text.trim())) {
        const key = `${a.text.trim()} ${b.text.trim()}`;
        if (!nameCache.has(key)) nameCache.set(key, fakeCompany(rand));
        const rep = nameCache.get(key)!.split(' ');
        a.text = rep[0] ?? 'Fake';
        b.text = rep.slice(1).join(' ') || 'Company';
        i++;
      }
    }
    return {
      ...page,
      words: words.map(w => {
        let txt = redactText(w.text, { rand, nameCache, gstinCache, panCache, phoneCache, emailCache, accountCache, ifscCache, pinCache, map });
        for (const tok of protectedTokens) {
          if (txt.toLowerCase().includes(tok.toLowerCase())) {
            if (!nameCache.has(tok)) nameCache.set(tok, 'Redacted');
            txt = txt.replace(new RegExp(tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), nameCache.get(tok)!);
          }
        }
        return { ...w, text: txt };
      }),
    };
  });

  if (opts.scaleAmounts) {
    applyAmountScaling(pages, rand);
  }

  const qrPayloads = doc.qrPayloads ? [] : undefined; // remove QR payloads

  return {
    doc: { ...doc, pages, qrPayloads, fileHash: 'redacted-' + doc.fileHash.slice(0, 8) },
    mapping: {
      names: Object.fromEntries(nameCache),
      gstins: Object.fromEntries(gstinCache),
      pans: Object.fromEntries(panCache),
      phones: Object.fromEntries(phoneCache),
      emails: Object.fromEntries(emailCache),
      accounts: Object.fromEntries(accountCache),
      ifsc: Object.fromEntries(ifscCache),
      pins: Object.fromEntries(pinCache),
    },
  };
}

interface CacheCtx {
  rand: () => number;
  nameCache: Map<string, string>;
  gstinCache: Map<string, string>;
  panCache: Map<string, string>;
  phoneCache: Map<string, string>;
  emailCache: Map<string, string>;
  accountCache: Map<string, string>;
  ifscCache: Map<string, string>;
  pinCache: Map<string, string>;
  map: RedactResult['mapping'];
}

function redactText(text: string, c: CacheCtx): string {
  let s = text;

  s = s.replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, pan => {
    if (!c.panCache.has(pan)) c.panCache.set(pan, fakePan(c.rand));
    return c.panCache.get(pan)!;
  });

  s = s.replace(/\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]{2}[0-9A-Z]\b/gi, gstin => {
    const up = gstin.toUpperCase();
    if (!c.gstinCache.has(up)) c.gstinCache.set(up, fakeGstin(up, c.rand));
    return c.gstinCache.get(up)!;
  });

  s = s.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, email => {
    if (!c.emailCache.has(email)) c.emailCache.set(email, fakeEmail(c.rand));
    return c.emailCache.get(email)!;
  });

  s = s.replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, phone => {
    if (!c.phoneCache.has(phone)) c.phoneCache.set(phone, fakePhone(c.rand));
    return c.phoneCache.get(phone)!;
  });

  s = s.replace(/\b([A-Z]{4}0[A-Z0-9]{6})\b/g, ifsc => {
    const key = ifsc.toUpperCase();
    if (!c.ifscCache.has(key)) c.ifscCache.set(key, fakeIfsc(c.rand));
    return c.ifscCache.get(key)!;
  });

  s = s.replace(/\b(\d{9,18})\b/g, acc => {
    if (!c.accountCache.has(acc)) c.accountCache.set(acc, fakeAccount(c.rand));
    return c.accountCache.get(acc)!;
  });

  s = s.replace(/\b(\d{6})\b/g, pin => {
    if (pin.length !== 6) return pin;
    if (!c.pinCache.has(pin)) c.pinCache.set(pin, fakePin(c.rand));
    return c.pinCache.get(pin)!;
  });

  s = s.replace(/\b(?:M\/s\.?\s+)?([A-Z][a-zA-Z&]+(?:\s+[A-Z][a-zA-Z&.]+){0,4})\s+(?:Pvt\.?\s+Ltd|Private\s+Limited|Ltd|Limited|LLP|Traders|Enterprises|Industries|Suppliers|Agencies|Distributors)\b/g,
    full => {
      const key = full.trim();
      if (!c.nameCache.has(key)) c.nameCache.set(key, fakeCompany(c.rand));
      return c.nameCache.get(key)!;
    });

  return s;
}

function emptyMapping(): RedactResult['mapping'] {
  return { names: {}, gstins: {}, pans: {}, phones: {}, emails: {}, accounts: {}, ifsc: {}, pins: {} };
}

function fakeCompany(rand: () => number): string {
  const first = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
  const suffix = COMPANY_SUFFIX[Math.floor(rand() * COMPANY_SUFFIX.length)];
  return `${first} ${last} ${suffix}`;
}

function fakeGstin(original: string, rand: () => number): string {
  const state = original.slice(0, 2);
  const pan = fakePan(rand);
  const entity = '1';
  const z = 'Z';
  const first14 = state + pan + entity + z;
  return first14 + gstinCheckChar(first14);
}

function fakePan(rand: () => number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const L = () => letters[Math.floor(rand() * 26)];
  const D = () => String(Math.floor(rand() * 10));
  return L() + L() + L() + 'P' + L() + D() + D() + D() + D() + L();
}

function fakeEmail(rand: () => number): string {
  const name = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)].toLowerCase();
  const n = Math.floor(rand() * 10000);
  return `${name}.${n}@example.invalid`;
}

function fakePhone(rand: () => number): string {
  const first = ['9', '8', '7', '6'][Math.floor(rand() * 4)];
  let rest = first;
  for (let i = 0; i < 9; i++) rest += String(Math.floor(rand() * 10));
  return rest;
}

function fakeIfsc(rand: () => number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const L = () => letters[Math.floor(rand() * 26)];
  return L() + L() + L() + L() + '0' + String(Math.floor(rand() * 1000000)).padStart(6, '0');
}

function fakeAccount(rand: () => number): string {
  let s = '';
  for (let i = 0; i < 12; i++) s += String(Math.floor(rand() * 10));
  return s;
}

function fakePin(rand: () => number): string {
  const first = ['1', '2', '3', '4', '5', '6', '7', '8', '9'][Math.floor(rand() * 9)];
  let rest = first;
  for (let i = 0; i < 5; i++) rest += String(Math.floor(rand() * 10));
  return rest;
}

function applyAmountScaling(pages: OcrPage[], rand: () => number): void {
  const factor = 1 + Math.floor(rand() * 3);
  if (factor === 1) return;
  for (const p of pages) {
    for (const w of p.words) {
      if (!/^\d[\d,]*(\.\d{1,2})?$/.test(w.text)) continue;
      const value = Number(w.text.replace(/,/g, ''));
      if (!Number.isFinite(value) || value === 0) continue;
      const scaled = value * factor;
      w.text = scaled.toFixed(2);
    }
  }
}

export function assertNoOriginalSurvives(original: OcrDocument, result: RedactResult, protectedList: string[]): string[] {
  const violations: string[] = [];
  const texts = result.doc.pages.flatMap(p => p.words.map(w => w.text)).join(' ');
  for (const secret of protectedList) {
    if (secret.length > 3 && texts.includes(secret)) violations.push(secret);
  }
  void original;
  return violations;
}
