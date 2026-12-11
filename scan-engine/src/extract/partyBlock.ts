// src/extract/partyBlock.ts
// Reads one party block (supplier, buyer, consignee) from lines of words: name, address, GSTIN, PAN, state.
import type { Field, Issue, Party, Word } from '../core/types.ts';
import type { Line } from '../layout/lines.ts';
import { cleanId, gstinShapeOk, gstinValid, panShapeOk, repairGstin, STATE_NAMES, statesInText } from './gstBasics.ts';
import { bboxOf, issue, mk, missingField } from './fieldUtil.ts';
import { normTok } from './labelScan.ts';
import { TITLE_WORDS } from './labels.ts';

export interface GstinFind { value: string | null; raw: string; status: 'ok' | 'repaired' | 'invalid' | 'none'; words: Word[] }
const GSTIN_LABELS = new Set(['gstin', 'gstin/uin', 'gst', 'uin', 'gstn']);

/** Finds a GSTIN in a list of words: a 15-character token, or a token after a GSTIN label (also split over several words). */
export function findGstin(words: Word[]): GstinFind {
  const none: GstinFind = { value: null, raw: '', status: 'none', words: [] };
  let invalid: GstinFind | null = null;
  for (let i = 0; i < words.length; i++) {
    const raw = (words[i] as Word).text;
    const c = cleanId(raw);
    const afterLabel = i > 0 && (GSTIN_LABELS.has(normTok((words[i - 1] as Word).text)) || (normTok((words[i - 1] as Word).text) === 'no' && i > 1 && normTok((words[i - 2] as Word).text) === 'gst'));
    if (c.length === 15 && (gstinShapeOk(c) || afterLabel || repairGstin(c) !== null || /^[0-9]{2}/.test(c))) {
      if (gstinValid(c)) return { value: c, raw, status: 'ok', words: [words[i] as Word] };
      const r = repairGstin(c);
      if (r) return { value: r, raw, status: 'repaired', words: [words[i] as Word] };
      invalid ??= { value: null, raw, status: 'invalid', words: [words[i] as Word] };
    } else if (afterLabel && c.length >= 3) {
      // value split by spaces: join up to 4 words
      let acc = c; const used = [words[i] as Word];
      for (let j = i + 1; j < words.length && j < i + 4 && acc.length < 15; j++) { acc += cleanId((words[j] as Word).text); used.push(words[j] as Word); }
      if (acc.length === 15) {
        if (gstinValid(acc)) return { value: acc, raw: used.map((u) => u.text).join(' '), status: 'ok', words: used };
        const r = repairGstin(acc);
        if (r) return { value: r, raw: used.map((u) => u.text).join(' '), status: 'repaired', words: used };
      }
      if (c.length >= 10 && c.length <= 17) invalid ??= { value: null, raw, status: 'invalid', words: [words[i] as Word] };
    }
  }
  return invalid ?? none;
}

export function isTitleLine(text: string): boolean {
  const toks = text.toLowerCase().split(/[\s()\-:|]+/).filter(Boolean);
  return toks.length > 0 && toks.every((t) => TITLE_WORDS.has(t) || /^[-_=*.]+$/.test(t));
}
const isDevanagariOnly = (s: string): boolean => /[\u0900-\u097F]/.test(s) && !/[A-Za-z0-9]/.test(s);
const isRule = (s: string): boolean => s.replace(/[-_=*.\s]/g, '') === '';
const CONTACT = new Set(['ph', 'phone', 'mob', 'mobile', 'tel', 'email', 'e-mail', 'web', 'website', 'fax', 'cin', 'fssai', 'dl', 'lic']);

export interface ParsedBlock {
  party: Party; issues: Issue[]; gstinWords: Word[];
  explicitState: string | null;   // from 'State: X, Code: NN' (code wins) or a state name in the text
  explicitCode: string | null; stateFromName: string | null;
}

function lineKey(t: string): string { return normTok(t.split(' ')[0] ?? ''); }

/** `lines`: the lines of the block with any label already removed. `who` names the party in issue codes. */
export function parseBlock(lines: Line[], page: number, who: 'supplier' | 'buyer' | 'consignee'): ParsedBlock {
  const issues: Issue[] = [];
  const allWords = lines.flatMap((L) => L.words);
  const g = findGstin(allWords);
  const gstinSet = new Set(g.words);
  // PAN: 'PAN : ABCDE1234F'
  let panRaw = '', panWords: Word[] = [];
  for (let i = 0; i < allWords.length; i++) {
    const n = normTok((allWords[i] as Word).text);
    if ((n === 'pan' || n === 'pan/it') && allWords[i + 1]) {
      let j = i + 1;
      if (normTok((allWords[j] as Word).text) === 'no') j++;
      const c = cleanId(((allWords[j] as Word | undefined)?.text) ?? '');
      if (c.length >= 8) { panRaw = (allWords[j] as Word).text; panWords = [allWords[j] as Word]; break; }
    }
  }
  // lines for name and address
  const rest: Line[] = [];
  let explicitCode: string | null = null, stateFromName: string | null = null, stateLineText = '';
  for (const L of lines) {
    const text = L.words.filter((w) => !gstinSet.has(w)).map((w) => w.text).join(' ').trim();
    const low = text.toLowerCase();
    if (text === '' || isRule(text) || isTitleLine(text) || isDevanagariOnly(text)) continue;
    const key = lineKey(text);
    if (GSTIN_LABELS.has(key) || (key === 'gst' && /no|in/.test(normTok(text.split(' ')[1] ?? ''))) || key === 'pan' || key === 'pan/it') continue;
    if (key === 'state' || low.startsWith('state code') || /\bcode\s*:/.test(low)) {
      stateLineText += ' ' + text;
      const toks = text.split(/[\s,:()\-]+/).filter(Boolean);
      for (let i = 0; i < toks.length; i++) if (normTok(toks[i] as string) === 'code' && toks[i + 1] && /^[0-9]{2}$/.test(toks[i + 1] as string)) explicitCode = toks[i + 1] as string;
      const named = statesInText(text);
      if (named[0]) stateFromName = named[0];
      continue;
    }
    if (CONTACT.has(key)) continue;
    rest.push(L);
  }
  let name = '', nameLines = 0;
  if (rest.length > 0) {
    name = (rest[0] as Line).words.map((w) => w.text).join(' ');
    nameLines = 1;
    // a long name wrapped on two lines: same letter size, no digits at the start
    const first = rest[0] as Line, second = rest[1];
    if (who === 'supplier' && second && second.h >= 0.92 * first.h && !/[0-9]/.test(second.words.map((w) => w.text).join(' ')) &&
        !/^(no|plot|door|shop|flat|#)\b/i.test(second.words[0]?.text ?? '') && second.top - first.bottom < first.h * 1.2) {
      name += ' ' + second.words.map((w) => w.text).join(' '); nameLines = 2;
    }
  }
  const addrLines = rest.slice(nameLines);
  const addr = addrLines.map((L) => L.words.map((w) => w.text).join(' ')).join(', ');
  if (stateFromName === null && addr) { const n = statesInText(addr); if (n.length === 1) stateFromName = n[0] as string; }

  const nameWords = rest.slice(0, nameLines).flatMap((L) => L.words);
  const nameF: Field<string> = name ? mk(name, 0.85, 'ok', { raw: name, where: bboxOf(page, nameWords) }) : missingField<string>();
  const addrF: Field<string> | undefined = addr ? mk(addr, 0.8, 'ok', { raw: addr, where: bboxOf(page, addrLines.flatMap((L) => L.words)) }) : undefined;

  let gstinF: Field<string> = missingField<string>();
  if (g.status === 'ok') gstinF = mk(g.value, 0.97, 'ok', { raw: g.raw, where: bboxOf(page, g.words) });
  else if (g.status === 'repaired') {
    gstinF = mk(g.value, 0.7, 'repaired', { raw: g.raw, where: bboxOf(page, g.words) });
    issues.push(issue(who.toUpperCase() + '_GSTIN_REPAIRED', 'warn', 'The ' + who + ' GSTIN was misread and repaired: ' + g.raw + ' to ' + g.value, who + '.gstin'));
  } else if (g.status === 'invalid') {
    gstinF = mk<string>(null, 0.2, 'low', { raw: g.raw, where: bboxOf(page, g.words) });
    issues.push(issue(who.toUpperCase() + '_GSTIN_INVALID', 'warn', 'The ' + who + ' GSTIN ' + g.raw + ' fails the check character', who + '.gstin', 'Check the GSTIN on the bill'));
  }

  // PAN versus GSTIN (E7)
  let panF: Field<string> = missingField<string>();
  const pan = cleanId(panRaw);
  if (panRaw) {
    if (!panShapeOk(pan)) panF = mk<string>(null, 0.2, 'low', { raw: panRaw, where: bboxOf(page, panWords) });
    else if (gstinF.value && gstinF.value.slice(2, 12) !== pan) {
      panF = mk<string>(null, 0.3, 'conflict', { raw: panRaw, where: bboxOf(page, panWords), alternatives: [{ value: pan, confidence: 0.5 }, { value: gstinF.value.slice(2, 12), confidence: 0.5 }] });
      issues.push(issue('PAN_GSTIN_MISMATCH', 'warn', 'The PAN ' + pan + ' is not the PAN inside the GSTIN ' + gstinF.value, who + '.pan'));
    } else panF = mk(pan, 0.95, 'ok', { raw: panRaw, where: bboxOf(page, panWords) });
  }

  // state (E8): printed code, printed name and GSTIN must agree
  const fromGstin = gstinF.value ? gstinF.value.slice(0, 2) : null;
  const printed = explicitCode ?? stateFromName;
  const cands = [explicitCode, stateFromName, fromGstin].filter((c): c is string => !!c);
  const distinct = [...new Set(cands)];
  let stateF: Field<string> = missingField<string>();
  const unknownCode = explicitCode !== null && STATE_NAMES[explicitCode] === undefined;
  if (distinct.length === 1 && !unknownCode) stateF = mk(distinct[0] as string, cands.length >= 2 ? 0.97 : fromGstin ? 0.9 : 0.8, 'ok', { raw: stateLineText.trim() || (fromGstin ? 'from GSTIN' : '') });
  else if (distinct.length > 1) {
    stateF = mk<string>(null, 0.3, 'conflict', { raw: stateLineText.trim(), alternatives: distinct.map((v) => ({ value: v, confidence: 0.5 })) });
    issues.push(issue('STATE_CODE_MISMATCH', 'warn', 'State code, state name and GSTIN of the ' + who + ' do not agree: ' + distinct.join(' / '), who + '.stateCode', 'Check the state'));
  } else if (unknownCode) stateF = mk<string>(null, 0.2, 'low', { raw: explicitCode as string });
  void printed;
  const party: Party = { name: nameF, gstin: gstinF, pan: panF, stateCode: stateF };
  if (addrF) party.address = addrF;
  return { party, issues, gstinWords: g.words, explicitState: stateLineText.trim() || null, explicitCode, stateFromName };
}
